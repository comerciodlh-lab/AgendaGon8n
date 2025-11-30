
import React, { useMemo, useState } from 'react';
import { DollarSign, Calendar as CalendarIcon, Check, Download, PieChart, Users, TrendingUp, CreditCard, BarChart3, Filter } from 'lucide-react';
import { Appointment, Service, Staff, AppointmentStatus } from '../types';
import { THEME_CLASSES } from '../constants';
import { getFirstDayOfMonth, getLastDayOfMonth, formatCurrency, addDays, dateToString, formatDateES } from '../utils';

export const ReportsPanel = ({ appointments, services, staff, config }: any) => {
  const theme = THEME_CLASSES[config.theme as keyof typeof THEME_CLASSES];
  const [filters, setFilters] = useState({
    start: getFirstDayOfMonth(),
    end: getLastDayOfMonth(),
    status: 'all' as 'all' | AppointmentStatus,
    staffId: 'all'
  });

  const reportData = useMemo(() => {
    return appointments.filter((a: Appointment) => {
       const inDateRange = a.date >= filters.start && a.date <= filters.end;
       const statusMatch = filters.status === 'all' || a.status === filters.status;
       const staffMatch = filters.staffId === 'all' || a.staffId === filters.staffId;
       return inDateRange && statusMatch && staffMatch;
    });
  }, [appointments, filters]);

  // Derived Statistics
  const totalApts = reportData.length;
  const totalRevenue = reportData.reduce((sum: number, a: Appointment) => sum + (a.status !== 'cancelled' ? a.price : 0), 0);
  const completedApts = reportData.filter((a: Appointment) => a.status === 'completed').length;
  const completionRate = totalApts ? Math.round((completedApts/totalApts)*100) : 0;
  const averageTicket = completedApts ? totalRevenue / completedApts : 0;

  // Chart Data Preparation: Daily Revenue
  const dailyRevenue = useMemo(() => {
      const daysMap = new Map();
      // Initialize all days in range with 0
      let curr = new Date(filters.start);
      const end = new Date(filters.end);
      while(curr <= end) {
          daysMap.set(dateToString(curr), 0);
          curr = addDays(curr, 1);
      }
      
      // Fill data
      reportData.forEach((a: Appointment) => {
          if(a.status === 'completed' || a.status === 'confirmed') {
              const currentVal = daysMap.get(a.date) || 0;
              daysMap.set(a.date, currentVal + a.price);
          }
      });
      
      return Array.from(daysMap.entries()).map(([date, value]) => ({ date, value }));
  }, [reportData, filters]);

  const maxRevenueDay = Math.max(...dailyRevenue.map(d => d.value as number), 100);

  const stats = [
    { label: 'Total Ingresos', value: formatCurrency(totalRevenue, config.currency), icon: DollarSign, colorClass: 'text-green-600', bgClass: 'bg-green-50 dark:bg-green-900/20', borderClass: 'border-green-200 dark:border-green-800' },
    { label: 'Citas Totales', value: totalApts, icon: CalendarIcon, colorClass: 'text-blue-600', bgClass: 'bg-blue-50 dark:bg-blue-900/20', borderClass: 'border-blue-200 dark:border-blue-800' },
    { label: 'Ticket Promedio', value: formatCurrency(averageTicket, config.currency), icon: CreditCard, colorClass: 'text-purple-600', bgClass: 'bg-purple-50 dark:bg-purple-900/20', borderClass: 'border-purple-200 dark:border-purple-800' },
    { label: 'Tasa Completado', value: completionRate + '%', icon: TrendingUp, colorClass: 'text-orange-600', bgClass: 'bg-orange-50 dark:bg-orange-900/20', borderClass: 'border-orange-200 dark:border-orange-800' },
  ];

  const handleExportCSV = () => {
    // SEPARATOR: Usamos punto y coma (;) para compatibilidad nativa con Excel en español (formato tabla)
    const SEP = ';';
    
    // 1. Encabezados de la Tabla
    const headers = [
      'ID Cita', 
      'Cliente', 
      'Teléfono',
      'Email',
      'Servicio', 
      'Empleado Asignado', 
      'Fecha', 
      'Hora', 
      'Duración (min)', 
      `Precio (${config.currency})`, 
      'Estado',
      'Notas'
    ];

    // 2. Mapa de traducción de estados
    const statusMap: Record<string, string> = {
        'confirmed': 'Confirmada',
        'pending': 'Pendiente',
        'completed': 'Completada',
        'cancelled': 'Cancelada'
    };

    // 3. Función segura para strings en CSV
    const safeString = (str: string | undefined) => {
        if (!str) return '';
        // Reemplazar saltos de línea por espacio y escapar comillas
        const clean = str.toString().replace(/[\r\n]+/g, ' ').replace(/"/g, '""');
        return `"${clean}"`;
    };

    // 4. Generar filas de datos
    const rows = reportData.map((a: Appointment) => {
        const serviceName = services.find((s:Service) => s.id === a.serviceId)?.name || 'Servicio eliminado';
        const staffName = staff.find((s:Staff) => s.id === a.staffId)?.name || 'Sin asignar';
        const dateFormatted = new Date(a.date).toLocaleDateString('es-ES'); 

        return [
            safeString(a.id),
            safeString(a.clientName),
            safeString(a.clientPhone),
            safeString(a.clientEmail),
            safeString(serviceName),
            safeString(staffName),
            safeString(dateFormatted),
            safeString(a.time),
            a.duration, 
            // Asegurar formato numérico compatible con Excel local (coma decimal si es necesario, o raw)
            // Aquí enviamos el número raw, Excel suele interpretarlo bien si el SEP es ;
            a.price,    
            safeString(statusMap[a.status] || a.status),
            safeString(a.notes)
        ].join(SEP);
    });

    // 5. Construir Sección de Resumen (Header del Reporte)
    const summaryRows = [
        `REPORTE DE ACTIVIDAD - ${config.companyName.toUpperCase()}`,
        `Generado el:;${new Date().toLocaleString('es-ES')}`,
        `Rango:;${formatDateES(filters.start)} al ${formatDateES(filters.end)}`,
        `Total Ingresos:;${formatCurrency(totalRevenue, config.currency)}`,
        `Total Citas:;${totalApts}`,
        '' // Línea vacía separadora
    ].join('\n');

    // 6. Unir todo
    const csvContent = '\uFEFF' + summaryRows + '\n' + headers.join(SEP) + '\n' + rows.join('\n');
    
    // 7. Descargar
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csvContent], { type: 'text/csv;charset=utf-8;' }));
    link.download = `Reporte_Agenda_${filters.start}_${filters.end}.csv`;
    link.click();
  };

  return (
    <div className="flex flex-col h-full bg-gray-50 dark:bg-gray-900 overflow-hidden">
       {/* Filters Header */}
       <div className="bg-white dark:bg-gray-800 p-4 border-b border-gray-200 dark:border-gray-700 shadow-sm z-10">
           <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
               <div>
                   <h2 className="text-xl font-bold text-gray-800 dark:text-gray-100 flex items-center gap-2">
                       <BarChart3 className={`w-6 h-6 ${theme.text}`}/> Panel de Reportes
                   </h2>
                   <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Analiza el rendimiento de tu negocio.</p>
               </div>
               
               <div className="flex flex-wrap items-center gap-2 w-full md:w-auto bg-gray-50 dark:bg-gray-700 p-1.5 rounded-lg border border-gray-200 dark:border-gray-600">
                  <div className="flex items-center gap-2 px-2 border-r border-gray-200 dark:border-gray-600">
                      <Filter size={14} className="text-gray-400"/>
                      <span className="text-xs font-bold text-gray-500 uppercase">Filtros</span>
                  </div>
                  <input type="date" className="bg-white dark:bg-gray-800 border-none rounded shadow-sm text-xs py-1.5 px-2 focus:ring-0 text-gray-700 dark:text-gray-200" value={filters.start} onChange={e => setFilters({...filters, start: e.target.value})} />
                  <span className="text-gray-400 text-xs">-</span>
                  <input type="date" className="bg-white dark:bg-gray-800 border-none rounded shadow-sm text-xs py-1.5 px-2 focus:ring-0 text-gray-700 dark:text-gray-200" value={filters.end} onChange={e => setFilters({...filters, end: e.target.value})} />
                  
                  <select className="bg-white dark:bg-gray-800 border-none rounded shadow-sm text-xs py-1.5 pl-2 pr-6 focus:ring-0 text-gray-700 dark:text-gray-200 cursor-pointer" value={filters.staffId} onChange={e => setFilters({...filters, staffId: e.target.value})}>
                     <option value="all">Todo el equipo</option>
                     {staff.map((s: Staff) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>

                  <button onClick={handleExportCSV} className={`ml-auto px-3 py-1.5 text-xs font-medium text-white rounded shadow-sm hover:opacity-90 transition-opacity flex items-center gap-1 ${theme.bg}`}>
                      <Download size={12} /> Excel / CSV
                  </button>
               </div>
           </div>
       </div>

       {/* Content Scrollable */}
       <div className="flex-1 overflow-auto p-4 md:p-6 custom-scrollbar">
          <div className="max-w-7xl mx-auto space-y-6">
              
              {/* Stats Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                 {stats.map((stat, idx) => (
                   <div key={idx} className={`bg-white dark:bg-gray-800 p-5 rounded-xl border ${stat.borderClass} shadow-sm flex items-center justify-between hover:shadow-md transition-all group`}>
                     <div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 font-bold uppercase tracking-wide mb-1">{stat.label}</p>
                        <h3 className="text-2xl font-black text-gray-800 dark:text-gray-100">{stat.value}</h3>
                     </div>
                     <div className={`p-3 rounded-xl ${stat.bgClass} ${stat.colorClass} group-hover:scale-110 transition-transform`}>
                        <stat.icon size={24} strokeWidth={2.5}/>
                     </div>
                   </div>
                 ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Revenue Chart */}
                  <div className="lg:col-span-2 bg-white dark:bg-gray-800 p-6 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700">
                      <h3 className="font-bold text-gray-800 dark:text-gray-100 mb-6 flex items-center gap-2">
                          <TrendingUp className="w-5 h-5 text-gray-500"/> Ingresos Diarios
                      </h3>
                      
                      {/* CSS Bar Chart */}
                      <div className="h-64 flex items-end gap-2 sm:gap-4 pb-2 border-b border-gray-100 dark:border-gray-700">
                          {dailyRevenue.length > 0 ? dailyRevenue.map((d: any, i: number) => {
                              const heightPerc = (d.value / maxRevenueDay) * 100;
                              const isMax = d.value === maxRevenueDay && d.value > 0;
                              return (
                                  <div key={i} className="flex-1 flex flex-col justify-end group relative min-w-[10px]">
                                      {/* Tooltip */}
                                      <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 bg-gray-800 text-white text-[10px] py-1 px-2 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-10 pointer-events-none">
                                          {formatDateES(d.date).split(',')[0]} - {formatCurrency(d.value, config.currency)}
                                      </div>
                                      
                                      <div 
                                          className={`w-full rounded-t-md transition-all duration-500 hover:opacity-80 ${isMax ? theme.bg : 'bg-gray-200 dark:bg-gray-700'}`}
                                          style={{ height: `${Math.max(heightPerc, 4)}%` }}
                                      ></div>
                                  </div>
                              )
                          }) : (
                              <div className="w-full h-full flex items-center justify-center text-gray-400 text-sm">No hay datos para mostrar</div>
                          )}
                      </div>
                      <div className="flex justify-between mt-2 text-xs text-gray-400">
                          <span>{filters.start}</span>
                          <span>{filters.end}</span>
                      </div>
                  </div>

                  {/* Service Distribution */}
                  <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 flex flex-col">
                      <h3 className="font-bold text-gray-800 dark:text-gray-100 mb-6 flex items-center gap-2">
                          <PieChart className="w-5 h-5 text-gray-500"/> Top Servicios
                      </h3>
                      <div className="flex-1 overflow-y-auto space-y-4 pr-2 custom-scrollbar">
                          {services.map((s: Service) => {
                              const rev = reportData.filter((a: Appointment) => a.serviceId === s.id && a.status !== 'cancelled').reduce((acc: number, cur: Appointment) => acc + cur.price, 0);
                              if (rev === 0) return null;
                              const percentage = totalRevenue ? Math.round((rev / totalRevenue) * 100) : 0;
                              
                              return (
                                  <div key={s.id} className="group">
                                      <div className="flex justify-between items-end mb-1">
                                          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{s.name}</span>
                                          <div className="text-right">
                                              <span className="text-sm font-bold text-gray-900 dark:text-white block">{formatCurrency(rev, config.currency)}</span>
                                              <span className="text-[10px] text-gray-400">{percentage}%</span>
                                          </div>
                                      </div>
                                      <div className="w-full bg-gray-100 dark:bg-gray-700 rounded-full h-2 overflow-hidden">
                                          <div 
                                              className={`h-full rounded-full ${theme.bg} transition-all duration-1000 group-hover:opacity-80`} 
                                              style={{ width: `${percentage}%` }}
                                          ></div>
                                      </div>
                                  </div>
                              );
                          })}
                          {totalRevenue === 0 && <div className="text-center text-gray-400 py-10 text-sm">Sin ingresos registrados</div>}
                      </div>
                  </div>
              </div>

              {/* Staff Performance */}
              <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700">
                   <h3 className="font-bold text-gray-800 dark:text-gray-100 mb-6 flex items-center gap-2">
                       <Users className="w-5 h-5 text-gray-500"/> Rendimiento de Equipo
                   </h3>
                   <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                       {staff.map((s: Staff) => {
                           const staffApts = reportData.filter((a: Appointment) => a.staffId === s.id);
                           const count = staffApts.length;
                           const revenue = staffApts.reduce((sum:number, a:Appointment) => sum + (a.status !== 'cancelled' ? a.price : 0), 0);
                           if (count === 0 && filters.staffId !== 'all') return null;

                           return (
                               <div key={s.id} className="flex items-center gap-4 p-4 rounded-lg border border-gray-100 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-500 transition-colors bg-gray-50/50 dark:bg-gray-700/20">
                                   <div className="relative">
                                       <img src={s.avatar} alt={s.name} className="w-12 h-12 rounded-full object-cover border-2 border-white dark:border-gray-600 shadow-sm" />
                                       <div className="absolute -bottom-1 -right-1 bg-white dark:bg-gray-700 text-[10px] font-bold px-1.5 py-0.5 rounded-md border border-gray-200 dark:border-gray-600 shadow-sm">{count} citas</div>
                                   </div>
                                   <div>
                                       <h4 className="font-bold text-gray-800 dark:text-gray-200 text-sm">{s.name}</h4>
                                       <p className={`text-sm font-bold ${theme.text}`}>{formatCurrency(revenue, config.currency)}</p>
                                   </div>
                               </div>
                           );
                       })}
                   </div>
              </div>

          </div>
       </div>
    </div>
  );
};
