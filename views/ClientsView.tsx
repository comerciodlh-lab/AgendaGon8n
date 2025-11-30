import React, { useMemo, useState } from 'react';
import { Users, Search, RotateCcw, DollarSign, Smartphone, Mail, MessageCircle, Star, Clock, UserPlus, TrendingUp, Download, Edit2, StickyNote, Plus } from 'lucide-react';
import { Appointment, Client, CompanyConfig } from '../types';
import { THEME_CLASSES } from '../constants';
import { formatCurrency, formatDateES } from '../utils';

export const ClientsView = ({ appointments, config, services, clients = [], setEditingClient, setClientModalOpen, currentUser }: any) => {
  const [search, setSearch] = useState('');
  const theme = THEME_CLASSES[config.theme as keyof typeof THEME_CLASSES];

  // Logic to aggregate clients from BOTH appointments (history) and stored clients
  const mergedClients = useMemo(() => {
    const clientMap = new Map();

    // 1. Initialize with Stored Clients
    clients.forEach((c: Client) => {
        // Normalize phone for key
        const key = c.phone ? c.phone.replace(/\D/g, '') : c.name.toLowerCase().trim();
        clientMap.set(key, {
            ...c,
            appointments: [],
            totalSpent: 0,
            lastVisit: null,
            firstVisit: null,
            isStored: true
        });
    });

    // 2. Merge with Appointment Data
    appointments.forEach((apt: Appointment) => {
      // Unique ID Key
      const key = apt.clientPhone ? apt.clientPhone.replace(/\D/g, '') : apt.clientName.toLowerCase().trim();
      
      if (!clientMap.has(key)) {
        // Create "Derived" client if not exists
        clientMap.set(key, {
          id: `derived_${key}`, // Temp ID
          name: apt.clientName,
          phone: apt.clientPhone,
          email: apt.clientEmail,
          appointments: [],
          totalSpent: 0,
          lastVisit: null,
          firstVisit: apt.date,
          isStored: false
        });
      }
      
      const client = clientMap.get(key);
      client.appointments.push(apt);
      
      if (apt.status === 'completed') {
        client.totalSpent += apt.price;
      }
      
      // Update visits
      if (!client.lastVisit || apt.date > client.lastVisit) {
        client.lastVisit = apt.date;
      }
      if (!client.firstVisit || apt.date < client.firstVisit) {
        client.firstVisit = apt.date;
      }
    });

    return Array.from(clientMap.values()).sort((a: any, b: any) => {
        // Sort by last visit, treating nulls as old
        const dateA = a.lastVisit || '0000-00-00';
        const dateB = b.lastVisit || '0000-00-00';
        return dateB.localeCompare(dateA);
    });
  }, [appointments, clients]);

  const filteredClients = mergedClients.filter((c: any) => 
    c.name.toLowerCase().includes(search.toLowerCase()) || 
    (c.phone && c.phone.includes(search))
  );

  const openWhatsApp = (phone: string) => {
    if (!phone) return;
    const cleanPhone = phone.replace(/\D/g, '');
    window.open(`https://wa.me/${cleanPhone}`, '_blank');
  };

  const handleEdit = (client: any) => {
      // If it's a stored client, pass the full object.
      // If derived, pass the derived data so it pre-fills the form to "create" them formally.
      const clientToEdit: Partial<Client> = {
          id: client.isStored ? client.id : undefined, // Undefined ID means "Create New" in logic usually, but here we might want to just prefill
          name: client.name,
          phone: client.phone,
          email: client.email,
          notes: client.notes
      };
      
      // If it IS stored, we pass the ID so the form updates instead of creates
      if (client.isStored) {
          setEditingClient(clientToEdit as Client);
      } else {
          // It's a derived client, we treat it as "Creating a new client based on this data"
          // but visually it feels like editing.
          // We setEditingClient to null to trigger "create" mode but prefill the form?
          // The ClientForm expects `editingClient` to mean "Update Mode".
          // So we should probably treat it as a new client with prefilled data.
          // Actually, let's pass it as editingClient but without an ID if we want to treat it as new,
          // OR pass it with a temp ID and handle logic.
          // Let's go with: Treat as New but prefill.
          setEditingClient({ ...clientToEdit, id: undefined }); 
      }
      setClientModalOpen(true);
  };

  const totalClients = mergedClients.length;
  const returningClients = mergedClients.filter((c: any) => c.appointments.length > 1).length;
  const avgSpent = totalClients > 0 
    ? mergedClients.reduce((acc: number, c: any) => acc + c.totalSpent, 0) / totalClients 
    : 0;
  
  // Calculate client status
  const getClientStatus = (client: any) => {
     const daysSinceLastVisit = client.lastVisit ? (new Date().getTime() - new Date(client.lastVisit).getTime()) / (1000 * 3600 * 24) : 999;
     
     if (client.isStored && !client.lastVisit) return { label: 'Registrado', color: 'bg-gray-100 text-gray-600 border-gray-200', icon: UserPlus };
     if (client.totalSpent > 150 && client.appointments.length > 3) return { label: 'VIP', color: 'bg-yellow-100 text-yellow-700 border-yellow-200', icon: Star };
     if (client.appointments.length === 1) return { label: 'Nuevo', color: 'bg-blue-100 text-blue-700 border-blue-200', icon: UserPlus };
     if (daysSinceLastVisit > 60) return { label: 'Inactivo', color: 'bg-gray-100 text-gray-500 border-gray-200', icon: Clock };
     return { label: 'Recurrente', color: 'bg-emerald-100 text-emerald-700 border-emerald-200', icon: RotateCcw };
  };

  const handleExportClients = () => {
    const SEP = ';';
    const BOM = '\uFEFF';

    const headers = [
      'Nombre Cliente',
      'Teléfono',
      'Email',
      'Notas',
      'Estado',
      'Visitas Totales',
      `Total Gastado (${config.currency})`,
      'Primera Visita',
      'Última Visita'
    ];

    const safeString = (str: any) => {
        if (!str) return '';
        return `"${String(str).replace(/"/g, '""')}"`;
    };

    const rows = filteredClients.map((c: any) => {
        const status = getClientStatus(c).label;
        return [
            safeString(c.name),
            safeString(c.phone),
            safeString(c.email),
            safeString(c.notes),
            safeString(status),
            c.appointments.length,
            c.totalSpent,
            safeString(c.firstVisit ? new Date(c.firstVisit).toLocaleDateString('es-ES') : ''),
            safeString(c.lastVisit ? new Date(c.lastVisit).toLocaleDateString('es-ES') : '')
        ].join(SEP);
    });

    const summary = [
        `LISTADO DE CLIENTES - ${config.companyName.toUpperCase()}`,
        `Generado el:;${new Date().toLocaleString('es-ES')}`,
        `Total Clientes listados:;${filteredClients.length}`,
        `Criterio búsqueda:;${search || 'Todos'}`,
        ''
    ].join('\n');

    const csvContent = BOM + summary + '\n' + headers.join(SEP) + '\n' + rows.join('\n');

    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csvContent], { type: 'text/csv;charset=utf-8;' }));
    link.download = `Clientes_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
  };

  return (
    <div className="flex flex-col h-full overflow-hidden bg-gray-50 dark:bg-gray-900">
      <div className="p-6 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 shadow-sm z-10">
         <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
           <div>
             <h2 className="text-2xl font-bold text-gray-800 dark:text-gray-100 flex items-center gap-2">
               <Users className={`w-7 h-7 ${theme.text}`}/> Gestión de Clientes
             </h2>
             <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Administra tu base de datos y fideliza a tus clientes.</p>
           </div>
           
           <div className="flex items-center gap-2 w-full md:w-auto">
             <div className="relative flex-1 md:w-64 group">
               <div className={`absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none transition-colors group-focus-within:${theme.text}`}>
                 <Search className="h-5 w-5 text-gray-400" />
               </div>
               <input 
                 type="text" 
                 placeholder="Buscar cliente..." 
                 className="block w-full pl-10 pr-3 py-2.5 border border-gray-300 dark:border-gray-600 rounded-xl leading-5 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-gray-100 placeholder-gray-400 focus:outline-none focus:bg-white dark:focus:bg-gray-800 focus:ring-2 focus:ring-blue-500 transition-all shadow-sm"
                 value={search}
                 onChange={(e) => setSearch(e.target.value)}
               />
             </div>
             
             <button 
                onClick={() => { setEditingClient(null); setClientModalOpen(true); }}
                className={`p-2.5 px-4 rounded-xl text-white shadow-sm transition-transform active:scale-95 flex items-center gap-2 font-medium ${theme.bg} ${theme.hover}`}
             >
                <Plus size={20} /> <span className="hidden sm:inline">Nuevo</span>
             </button>

             {currentUser?.role === 'admin' && (
                 <button 
                    onClick={handleExportClients}
                    className={`p-2.5 rounded-xl text-gray-700 bg-white border border-gray-200 hover:bg-gray-50 transition-transform active:scale-95`}
                    title="Exportar CSV"
                 >
                    <Download size={20} />
                 </button>
             )}
           </div>
         </div>
         
         <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-900/30 dark:to-blue-800/30 p-4 rounded-xl border border-blue-200 dark:border-blue-800 flex items-center gap-4 transition-transform hover:scale-[1.02]">
               <div className="bg-white dark:bg-blue-800 p-3 rounded-xl shadow-sm text-blue-600 dark:text-blue-300"><Users size={24}/></div>
               <div><p className="text-xs text-blue-600 dark:text-blue-300 font-bold uppercase tracking-wider">Total Clientes</p><h3 className="text-2xl font-black text-blue-900 dark:text-white">{totalClients}</h3></div>
            </div>
            <div className="bg-gradient-to-br from-emerald-50 to-emerald-100 dark:from-emerald-900/30 dark:to-emerald-800/30 p-4 rounded-xl border border-emerald-200 dark:border-emerald-800 flex items-center gap-4 transition-transform hover:scale-[1.02]">
               <div className="bg-white dark:bg-emerald-800 p-3 rounded-xl shadow-sm text-emerald-600 dark:text-emerald-300"><RotateCcw size={24}/></div>
               <div><p className="text-xs text-emerald-600 dark:text-emerald-300 font-bold uppercase tracking-wider">Recurrentes</p><h3 className="text-2xl font-black text-emerald-900 dark:text-white">{returningClients}</h3></div>
            </div>
            <div className="bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-900/30 dark:to-purple-800/30 p-4 rounded-xl border border-purple-200 dark:border-purple-800 flex items-center gap-4 transition-transform hover:scale-[1.02]">
               <div className="bg-white dark:bg-purple-800 p-3 rounded-xl shadow-sm text-purple-600 dark:text-purple-300"><DollarSign size={24}/></div>
               <div><p className="text-xs text-purple-600 dark:text-purple-300 font-bold uppercase tracking-wider">Ticket Promedio</p><h3 className="text-2xl font-black text-purple-900 dark:text-white">{formatCurrency(avgSpent, config.currency)}</h3></div>
            </div>
         </div>
      </div>

      <div className="flex-1 overflow-auto p-4 md:p-6 custom-scrollbar">
         {filteredClients.length > 0 ? (
           <div className="grid grid-cols-1 gap-4">
               {filteredClients.map((client: any) => {
                 const status = getClientStatus(client);
                 const StatusIcon = status.icon;

                 return (
                   <div key={client.id} className="bg-white dark:bg-gray-800 rounded-xl p-4 md:p-5 shadow-sm border border-gray-100 dark:border-gray-700 hover:shadow-md transition-all group flex flex-col md:flex-row md:items-center gap-4 md:gap-6 relative overflow-hidden">
                      {/* Decoration for stored clients */}
                      {client.isStored && <div className={`absolute top-0 left-0 w-1 h-full ${theme.bg}`}></div>}

                      {/* Avatar & Basic Info */}
                      <div className="flex items-center gap-4 flex-1">
                        <div className={`h-14 w-14 rounded-full bg-gradient-to-br from-gray-100 to-gray-200 dark:from-gray-700 dark:to-gray-600 flex items-center justify-center text-xl font-bold text-gray-500 dark:text-gray-300 shadow-inner`}>
                          {client.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                             {client.name}
                             <span className={`text-[10px] px-2 py-0.5 rounded-full border flex items-center gap-1 uppercase font-bold tracking-wide ${status.color}`}>
                               <StatusIcon size={10} /> {status.label}
                             </span>
                          </h3>
                          <div className="flex flex-col sm:flex-row gap-y-1 gap-x-4 mt-1 text-sm text-gray-500 dark:text-gray-400">
                             {client.phone && <span className="flex items-center gap-1.5"><Smartphone size={14} className="text-gray-400"/> {client.phone}</span>}
                             {client.email && <span className="flex items-center gap-1.5"><Mail size={14} className="text-gray-400"/> {client.email}</span>}
                          </div>
                          {client.notes && (
                              <div className="mt-2 text-xs text-gray-500 bg-yellow-50 dark:bg-yellow-900/10 border border-yellow-100 dark:border-yellow-900/30 p-1.5 rounded flex items-start gap-1">
                                  <StickyNote size={12} className="text-yellow-600 flex-shrink-0 mt-0.5"/>
                                  <span className="line-clamp-1">{client.notes}</span>
                              </div>
                          )}
                        </div>
                      </div>

                      {/* Metrics */}
                      <div className="grid grid-cols-3 gap-4 md:gap-8 py-3 md:py-0 border-t border-b md:border-0 border-gray-100 dark:border-gray-700">
                         <div>
                            <p className="text-xs text-gray-400 font-medium uppercase">Visitas</p>
                            <p className="font-bold text-gray-800 dark:text-gray-200">{client.appointments.length}</p>
                         </div>
                         <div>
                            <p className="text-xs text-gray-400 font-medium uppercase">Última</p>
                            <p className="font-bold text-gray-800 dark:text-gray-200">{client.lastVisit ? formatDateES(client.lastVisit).split(',')[0] : '-'}</p>
                         </div>
                         <div>
                            <p className="text-xs text-gray-400 font-medium uppercase">Total</p>
                            <p className={`font-bold ${client.totalSpent > 200 ? 'text-green-600 dark:text-green-400' : 'text-gray-800 dark:text-gray-200'}`}>{formatCurrency(client.totalSpent, config.currency)}</p>
                         </div>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-2 justify-end">
                         {client.phone && (
                           <button 
                             onClick={() => openWhatsApp(client.phone)}
                             className="flex items-center gap-2 px-3 py-2 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 rounded-lg hover:bg-green-100 dark:hover:bg-green-900/40 transition-colors font-medium text-xs border border-green-200 dark:border-green-800"
                           >
                             <MessageCircle size={16} />
                             <span className="hidden lg:inline">WhatsApp</span>
                           </button>
                         )}
                         
                         <button 
                            onClick={() => handleEdit(client)}
                            className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors border border-gray-200 dark:border-gray-600"
                            title="Editar Datos"
                         >
                             <Edit2 size={16}/>
                         </button>
                      </div>
                   </div>
                 );
               })}
           </div>
         ) : (
           <div className="flex flex-col items-center justify-center h-full text-center py-20 opacity-60">
             <div className="bg-gray-100 dark:bg-gray-800 p-6 rounded-full mb-4">
                <Search size={48} className="text-gray-400" />
             </div>
             <h3 className="text-xl font-bold text-gray-700 dark:text-gray-300">No se encontraron clientes</h3>
             <p className="text-gray-500 max-w-sm mx-auto mt-2">Intenta con otro nombre o número de teléfono.</p>
           </div>
         )}
      </div>
    </div>
  );
}