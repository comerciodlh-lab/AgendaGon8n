
import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Grid, CalendarRange, LayoutList, Search, X, Filter, Plus, Calendar as CalendarIcon, Briefcase, RefreshCw, Ban } from 'lucide-react';
import { Appointment, Staff, Service, AppointmentStyleRule } from '../types';
import { THEME_CLASSES } from '../constants';
import { getStartOfWeek, addDays, dateToString, formatDateES } from '../utils';
import { CurrentTimeIndicator } from '../components/SharedComponents';

export const AgendaView = ({ 
  currentDate, handleDateChange, setCurrentDate, handleSetToday, searchQuery, setSearchQuery, selectedStaffId, setSelectedStaffId, agendaStatusFilter, setAgendaStatusFilter, staff, timeSlots, services, config, setNewAptSlot, setAptModalOpen, handleAppointmentDrop, setEditingApt, appointments, syncingAppointmentId
}: any) => {
  const [viewMode, setViewMode] = useState<'day' | 'week' | 'list'>('day');
  const [draggedAptId, setDraggedAptId] = useState<string | null>(null);
  const [showResults, setShowResults] = useState(false);

  const theme = THEME_CLASSES[config.theme as keyof typeof THEME_CLASSES];

  // Global Search Results (for search bar dropdown)
  const globalSearchResults = useMemo(() => { 
      if (!searchQuery) return []; 
      return appointments.filter((a: Appointment) => a.clientName.toLowerCase().includes(searchQuery.toLowerCase()) || (a.clientPhone && a.clientPhone.includes(searchQuery))); 
  }, [appointments, searchQuery]);

  // View Logic
  const startOfWeek = useMemo(() => getStartOfWeek(currentDate), [currentDate]);
  
  const weekDates = useMemo(() => {
      const dates = [];
      for (let i = 0; i < 7; i++) {
          dates.push(addDays(startOfWeek, i));
      }
      return dates;
  }, [startOfWeek]);

  const endOfWeek = useMemo(() => addDays(startOfWeek, 6), [startOfWeek]);

  // Filtered Appointments based on VIEW MODE
  const viewAppointments = useMemo(() => {
    return appointments.filter((apt: Appointment) => {
       // 1. Date Filter
       let dateMatch = false;
       if (viewMode === 'week') {
           // Check if date is within week range
           const d = new Date(apt.date);
           const start = new Date(dateToString(startOfWeek));
           const end = new Date(dateToString(endOfWeek));
           // Use string comparison for safety against timezones in simple implementation
           dateMatch = apt.date >= dateToString(start) && apt.date <= dateToString(end);
       } else {
           // Day or List view: Exact match
           dateMatch = apt.date === currentDate;
       }

       // 2. Common Filters
       const staffMatch = selectedStaffId === 'all' || apt.staffId === selectedStaffId;
       const statusMatch = agendaStatusFilter === 'all' || apt.status === agendaStatusFilter;
       const searchMatch = searchQuery === '' || apt.clientName.toLowerCase().includes(searchQuery.toLowerCase());

       return dateMatch && staffMatch && statusMatch && searchMatch;
    });
  }, [appointments, viewMode, currentDate, startOfWeek, endOfWeek, selectedStaffId, agendaStatusFilter, searchQuery]);

  // Custom Navigation Handlers
  const handlePrev = () => {
      if (viewMode === 'week') handleDateChange(-7);
      else handleDateChange(-1);
  };

  const handleNext = () => {
      if (viewMode === 'week') handleDateChange(7);
      else handleDateChange(1);
  };

  const headerTitle = useMemo(() => {
      if (viewMode === 'week') {
          const options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' };
          const startStr = startOfWeek.toLocaleDateString('es-ES', options);
          const endStr = endOfWeek.toLocaleDateString('es-ES', options);
          return `${startStr} - ${endStr}`;
      }
      return formatDateES(currentDate);
  }, [viewMode, currentDate, startOfWeek, endOfWeek]);

  // View Toggle Button Component
  const ViewToggle = ({ mode, icon: Icon, label }: any) => (
    <button 
        onClick={() => setViewMode(mode)}
        className={`p-2 rounded-md transition-all flex items-center gap-2 text-sm ${viewMode === mode ? 'bg-gray-800 text-white shadow-sm dark:bg-gray-700' : 'text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-700'}`}
        title={label}
    >
        <Icon size={18} />
    </button>
  );

  // Render Helper: Appointment Card styles
  const getAppointmentStyle = (apt: Appointment) => {
    // 1. Base Styles (Status based fallback)
    const statusClasses: Record<string, string> = { 
        confirmed: `bg-${config.theme}-100 border-${config.theme}-200 text-${config.theme}-800 dark:bg-${config.theme}-900/50 dark:border-${config.theme}-800 dark:text-${config.theme}-200`, 
        pending: 'bg-yellow-50 border-yellow-200 text-yellow-800 dark:bg-yellow-900/30 dark:border-yellow-800 dark:text-yellow-200', 
        completed: 'bg-gray-100 border-gray-200 text-gray-600 dark:bg-gray-800 dark:border-gray-700 dark:text-gray-400 opacity-75', 
        cancelled: 'bg-red-50 border-red-200 text-red-800 dark:bg-red-900/30 dark:border-red-800 dark:text-red-300 opacity-50 line-through',
        blocked: 'bg-gray-700 border-gray-600 text-gray-200 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-300 opacity-90 repeating-linear-gradient(45deg,transparent,transparent_10px,#0000000d_10px,#0000000d_20px)'
    };
    
    let baseClass = statusClasses[apt.status] || statusClasses.confirmed;
    let customStyle: React.CSSProperties = {};

    // 2. Evaluation of Custom Rules
    // Skip styling rules for blocked slots to keep them distinct
    if (apt.status !== 'blocked' && config.stylingRules && config.stylingRules.length > 0) {
        config.stylingRules.forEach((rule: AppointmentStyleRule) => {
            let match = false;
            switch(rule.field) {
                case 'status':
                    match = rule.operator === 'equals' && apt.status === rule.value;
                    break;
                case 'serviceId':
                    match = rule.operator === 'equals' && apt.serviceId === rule.value;
                    break;
                case 'staffId':
                    match = rule.operator === 'equals' && apt.staffId === rule.value;
                    break;
                case 'clientName':
                    match = rule.operator === 'contains' && apt.clientName.toLowerCase().includes(rule.value.toLowerCase());
                    break;
                case 'price':
                    const val = parseFloat(rule.value);
                    if (!isNaN(val)) {
                         match = (rule.operator === 'greater' && apt.price > val) ||
                                 (rule.operator === 'less' && apt.price < val) ||
                                 (rule.operator === 'equals' && apt.price === val);
                    }
                    break;
            }

            if (match) {
                customStyle = {
                    backgroundColor: rule.style.backgroundColor,
                    color: rule.style.textColor,
                    borderColor: rule.style.backgroundColor
                };
            }
        });
    }

    return { className: baseClass, style: customStyle };
  };

  const handleDragOverCell = (e: React.DragEvent) => {
    e.preventDefault();
    // Visual feedback for drop target
    e.currentTarget.classList.add('bg-blue-50', 'dark:bg-blue-900/20');
  };

  const handleDragLeaveCell = (e: React.DragEvent) => {
    e.currentTarget.classList.remove('bg-blue-50', 'dark:bg-blue-900/20');
  };

  const handleDropCell = (e: React.DragEvent, time: string, staffId: string, date: string) => {
    e.preventDefault();
    e.currentTarget.classList.remove('bg-blue-50', 'dark:bg-blue-900/20');
    setDraggedAptId(null);
    handleAppointmentDrop(e, time, staffId, date);
  };

  return (
    <div className="flex flex-col h-full bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden transition-colors">
       {/* Header */}
       <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between p-4 border-b border-gray-100 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/50 gap-4">
          <div className="flex flex-col sm:flex-row items-center gap-4 w-full lg:w-auto">
             <div className="flex items-center justify-between w-full sm:w-auto gap-4">
                 <div className="flex items-center gap-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-1 shadow-sm">
                     <button onClick={handlePrev} className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-md text-gray-500 dark:text-gray-400 transition-all active:scale-90"><ChevronLeft size={18} /></button>
                     <button onClick={handleSetToday} className="px-3 py-1 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">Hoy</button>
                     <button onClick={handleNext} className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-md text-gray-500 dark:text-gray-400 transition-all active:scale-90"><ChevronRight size={18} /></button>
                 </div>
                 <h2 className="text-lg font-bold text-gray-800 dark:text-gray-100 capitalize whitespace-nowrap min-w-[180px] text-center sm:text-left">{headerTitle}</h2>
             </div>
             
             {/* View Switcher */}
             <div className="flex bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-1 shadow-sm">
                <ViewToggle mode="day" icon={Grid} label="Día" />
                <ViewToggle mode="week" icon={CalendarRange} label="Semana" />
                <ViewToggle mode="list" icon={LayoutList} label="Lista" />
             </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3 w-full lg:w-auto">
             <div className="relative w-full sm:w-auto z-20">
               <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
               <input type="text" placeholder="Buscar cliente..." className="pl-9 pr-4 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 w-full sm:w-64 transition-all bg-white dark:bg-gray-800 dark:text-gray-200" value={searchQuery} onChange={(e) => { setSearchQuery(e.target.value); setShowResults(true); }} onFocus={() => setShowResults(true)} onBlur={() => setTimeout(() => setShowResults(false), 200)} />
               {searchQuery && <button onClick={() => setSearchQuery('')} className="absolute right-3 top-1/2 transform -translate-y-1/2"><X size={12} className="text-gray-400 hover:text-gray-600"/></button>}
               {showResults && searchQuery && (
                 <div className="absolute top-full left-0 w-full sm:w-72 bg-white dark:bg-gray-800 shadow-xl rounded-lg border border-gray-200 dark:border-gray-700 mt-2 z-50 max-h-64 overflow-y-auto">
                    {globalSearchResults.length === 0 ? <div className="p-3 text-sm text-gray-500 text-center">No se encontraron citas</div> : <>{globalSearchResults.map((apt: Appointment) => (<button key={apt.id} className="w-full text-left p-3 hover:bg-blue-50 dark:hover:bg-blue-900/20 border-b border-gray-50 dark:border-gray-700 flex flex-col transition-colors group" onClick={() => { setCurrentDate(apt.date); setShowResults(false); }}><span className="font-bold text-sm text-gray-800 dark:text-gray-200 group-hover:text-blue-700">{apt.clientName}</span><div className="flex justify-between items-center mt-1"><span className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1"><CalendarIcon size={10}/> {formatDateES(apt.date)}</span><span className="text-xs font-medium text-gray-600 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 px-1.5 py-0.5 rounded">{apt.time}</span></div></button>))}</>}
                 </div>
               )}
             </div>
             <div className="flex w-full sm:w-auto gap-2">
                <div className="flex-1 sm:flex-none flex items-center bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-1 shadow-sm"><select value={selectedStaffId} onChange={(e) => setSelectedStaffId(e.target.value)} className="text-sm border-none focus:ring-0 text-gray-600 dark:text-gray-300 font-medium bg-transparent py-1 pl-2 pr-8 cursor-pointer w-full"><option value="all">Todo el Equipo</option>{staff.filter((s: Staff) => s.active).map((s: Staff) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
                <div className="flex-1 sm:flex-none flex items-center bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-1 shadow-sm"><Filter size={14} className="ml-2 text-gray-500 flex-shrink-0"/><select className="text-sm border-none focus:ring-0 text-gray-600 dark:text-gray-300 font-medium bg-transparent py-1 pl-2 pr-4 cursor-pointer capitalize w-full" value={agendaStatusFilter} onChange={(e) => setAgendaStatusFilter(e.target.value as any)}><option value="all">Todos</option><option value="confirmed">Confirmadas</option><option value="pending">Pendientes</option><option value="completed">Completadas</option><option value="cancelled">Canceladas</option></select></div>
             </div>
          </div>
       </div>

       {/* Body Content based on ViewMode */}
       <div className="flex-1 overflow-auto custom-scrollbar relative bg-white dark:bg-gray-800">
          
          {/* ================== DAY VIEW ================== */}
          {viewMode === 'day' && (
            <div className="flex min-w-max">
                 <div className="sticky left-0 z-20 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 w-16 flex-shrink-0 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.05)]">
                   <div className="h-12 border-b border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 sticky top-0 z-30"></div>
                   {timeSlots.map((time: string) => <div key={time} className="h-20 border-b border-gray-50 dark:border-gray-700/50 text-xs text-gray-400 flex items-start justify-center pt-2 relative group bg-white dark:bg-gray-800"><span className="bg-white dark:bg-gray-800 px-1 relative z-10 font-medium">{time}</span><div className="absolute w-full border-t border-gray-100 dark:border-gray-700/50 top-0 right-[-100vw] z-0"></div></div>)}
                 </div>
                 { (selectedStaffId === 'all' ? staff.filter((s: Staff) => s.active) : staff.filter((s: Staff) => s.id === selectedStaffId)).map((s: Staff) => (
                    <div key={s.id} className="flex-1 min-w-[200px] border-r border-gray-100 dark:border-gray-700 relative bg-white dark:bg-gray-800">
                       <div className="h-12 border-b border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 sticky top-0 z-10 flex items-center justify-center gap-2 shadow-sm"><div className="relative"><img src={s.avatar} className="w-6 h-6 rounded-full border border-white dark:border-gray-600 shadow-sm" alt={s.name} /><div className={`absolute bottom-0 right-0 w-2 h-2 rounded-full border border-white dark:border-gray-600 ${s.active ? 'bg-green-500' : 'bg-gray-300'}`}></div></div><span className="font-semibold text-sm text-gray-700 dark:text-gray-200 truncate max-w-[120px]">{s.name}</span></div>
                       <div className="relative">
                          {/* Current Time Indicator for Today */}
                          {currentDate === new Date().toISOString().split('T')[0] && <CurrentTimeIndicator startHour={config.startHour} />}
                          
                          {timeSlots.map((time: string) => (
                            <div 
                              key={time} 
                              className="h-20 border-b border-gray-50 dark:border-gray-700/50 hover:bg-gray-50 dark:hover:bg-gray-700/50 active:bg-gray-100 dark:active:bg-gray-700 transition-colors cursor-pointer group relative select-none touch-manipulation" 
                              onClick={() => { setNewAptSlot({ time, date: currentDate, staffId: s.id }); setAptModalOpen(true); }} 
                              onDragOver={handleDragOverCell}
                              onDragLeave={handleDragLeaveCell}
                              onDrop={(e) => handleDropCell(e, time, s.id, currentDate)}
                            >
                               <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                                   <div className={`bg-${config.theme}-50 dark:bg-${config.theme}-900/30 text-${config.theme}-500 rounded-full p-2 shadow-sm transform scale-90 group-hover:scale-100 transition-transform`}>
                                        <Plus size={20} strokeWidth={2.5}/>
                                   </div>
                               </div>
                            </div>
                          ))}
                          {viewAppointments.filter((apt: Appointment) => apt.staffId === s.id).map((apt: Appointment) => {
                             const startMin = parseInt(apt.time.split(':')[0]) * 60 + parseInt(apt.time.split(':')[1]);
                             const slotStartMin = config.startHour * 60;
                             const pixelsPerMinute = 80 / 30;
                             const top = (startMin - slotStartMin) * pixelsPerMinute;
                             const height = apt.duration * pixelsPerMinute;
                             const { className: styleClass, style: inlineStyle } = getAppointmentStyle(apt);
                             
                             const isSyncing = syncingAppointmentId === apt.id;
                             const isBeingDragged = draggedAptId === apt.id;
                             const isBlocked = apt.status === 'blocked';

                             return (
                               <div 
                                 key={apt.id} 
                                 draggable 
                                 onDragStart={(e) => { 
                                     e.dataTransfer.setData("appointmentId", apt.id); 
                                     setDraggedAptId(apt.id); 
                                 }} 
                                 onDragEnd={() => setDraggedAptId(null)}
                                 onClick={(e) => { e.stopPropagation(); setEditingApt(apt); setAptModalOpen(true); }} 
                                 className={`
                                   absolute left-1 right-1 rounded-md border p-2 text-xs shadow-sm cursor-pointer 
                                   transition-all overflow-hidden flex flex-col 
                                   ${styleClass} 
                                   ${isBeingDragged ? 'opacity-40 grayscale border-dashed border-gray-400' : 'hover:shadow-md hover:z-30'} 
                                   ${isSyncing ? 'ring-2 ring-yellow-400 ring-offset-1 z-50 pointer-events-none' : ''}
                                 `} 
                                 style={{ top: `${top}px`, height: `${height - 2}px`, zIndex: isBeingDragged ? 40 : 10, ...inlineStyle }}
                               >
                                  {isSyncing && (
                                     <div className="absolute inset-0 bg-yellow-50/20 backdrop-blur-[1px] flex items-center justify-center z-50 rounded-md">
                                        <RefreshCw className="w-4 h-4 text-yellow-600 animate-spin drop-shadow-sm" />
                                     </div>
                                  )}
                                  
                                  {isBlocked ? (
                                     <div className="flex flex-col items-center justify-center h-full text-gray-300">
                                        <Ban size={16} className="mb-1"/>
                                        <span className="font-bold uppercase tracking-wider text-[10px] text-center truncate w-full">{apt.clientName}</span>
                                     </div>
                                  ) : (
                                    <>
                                      <div className="font-bold flex items-center gap-1.5"><span>{apt.time}</span>{apt.googleEventId && <img src="https://upload.wikimedia.org/wikipedia/commons/a/a5/Google_Calendar_icon_%282020%29.svg" className="w-3 h-3" title="Sincronizado con Google"/>}</div>
                                      <div className="font-semibold truncate">{apt.clientName}</div><div className="truncate text-[10px] opacity-80">{services.find((svc: Service) => svc.id === apt.serviceId)?.name}</div>
                                    </>
                                  )}
                               </div>
                             );
                          })}
                       </div>
                    </div>
                 ))}
            </div>
          )}

          {/* ================== WEEK VIEW ================== */}
          {viewMode === 'week' && (
             <div className="flex min-w-max">
               <div className="sticky left-0 z-20 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 w-16 flex-shrink-0 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.05)]">
                 <div className="h-12 border-b border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 sticky top-0 z-30"></div>
                 {timeSlots.map((time: string) => <div key={time} className="h-20 border-b border-gray-50 dark:border-gray-700/50 text-xs text-gray-400 flex items-start justify-center pt-2 relative group bg-white dark:bg-gray-800"><span className="bg-white dark:bg-gray-800 px-1 relative z-10 font-medium">{time}</span><div className="absolute w-full border-t border-gray-100 dark:border-gray-700/50 top-0 right-[-100vw] z-0"></div></div>)}
               </div>
               {weekDates.map((date) => {
                   const dateStr = dateToString(date);
                   const isToday = dateStr === new Date().toISOString().split('T')[0];
                   const dayName = new Intl.DateTimeFormat('es-ES', { weekday: 'short' }).format(date);
                   const dayNumber = date.getDate();

                   return (
                       <div key={dateStr} className={`flex-1 min-w-[150px] border-r border-gray-100 dark:border-gray-700 relative bg-white dark:bg-gray-800 ${dateStr === currentDate ? 'bg-blue-50/30 dark:bg-blue-900/10' : ''}`}>
                           <div className={`h-12 border-b border-gray-100 dark:border-gray-700 sticky top-0 z-10 flex flex-col items-center justify-center shadow-sm ${isToday ? 'bg-blue-50 dark:bg-blue-900/30' : 'bg-gray-50 dark:bg-gray-800/50'}`}>
                               <span className={`text-xs uppercase font-bold ${isToday ? 'text-blue-600 dark:text-blue-400' : 'text-gray-500 dark:text-gray-400'}`}>{dayName}</span>
                               <div className={`text-sm font-bold flex items-center justify-center w-6 h-6 rounded-full ${isToday ? 'bg-blue-600 text-white' : 'text-gray-800 dark:text-gray-200'}`}>{dayNumber}</div>
                           </div>
                           <div className="relative">
                              {/* Current Time Indicator for this column if it is today */}
                              {isToday && <CurrentTimeIndicator startHour={config.startHour} />}

                              {timeSlots.map((time: string) => (
                                <div 
                                  key={time} 
                                  className="h-20 border-b border-gray-50 dark:border-gray-700/50 hover:bg-gray-50 dark:hover:bg-gray-700/50 active:bg-gray-100 dark:active:bg-gray-700 transition-colors cursor-pointer group relative select-none touch-manipulation" 
                                  onClick={() => { setNewAptSlot({ time, date: dateStr }); setAptModalOpen(true); }} 
                                  onDragOver={handleDragOverCell}
                                  onDragLeave={handleDragLeaveCell}
                                  onDrop={(e) => handleDropCell(e, time, selectedStaffId !== 'all' ? selectedStaffId : staff[0].id, dateStr)}
                                >
                                   <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                                       <div className={`bg-${config.theme}-50 dark:bg-${config.theme}-900/30 text-${config.theme}-500 rounded-full p-2 shadow-sm transform scale-90 group-hover:scale-100 transition-transform`}>
                                            <Plus size={20} strokeWidth={2.5}/>
                                       </div>
                                   </div>
                                </div>
                              ))}
                              {viewAppointments.filter((apt: Appointment) => apt.date === dateStr).map((apt: Appointment) => {
                                 const startMin = parseInt(apt.time.split(':')[0]) * 60 + parseInt(apt.time.split(':')[1]);
                                 const slotStartMin = config.startHour * 60;
                                 const pixelsPerMinute = 80 / 30;
                                 const top = (startMin - slotStartMin) * pixelsPerMinute;
                                 const height = apt.duration * pixelsPerMinute;
                                 const { className: styleClass, style: inlineStyle } = getAppointmentStyle(apt);
                                 const stf = staff.find((s: Staff) => s.id === apt.staffId);
                                 
                                 const isSyncing = syncingAppointmentId === apt.id;
                                 const isBeingDragged = draggedAptId === apt.id;
                                 const isBlocked = apt.status === 'blocked';
                                 
                                 return (
                                   <div 
                                     key={apt.id} 
                                     draggable 
                                     onDragStart={(e) => { 
                                        e.dataTransfer.setData("appointmentId", apt.id); 
                                        setDraggedAptId(apt.id); 
                                     }} 
                                     onDragEnd={() => setDraggedAptId(null)}
                                     onClick={(e) => { e.stopPropagation(); setEditingApt(apt); setAptModalOpen(true); }} 
                                     className={`
                                        absolute left-1 right-1 rounded-md border p-1.5 text-xs shadow-sm cursor-pointer 
                                        transition-all overflow-hidden flex flex-col 
                                        ${styleClass} 
                                        ${isBeingDragged ? 'opacity-40 grayscale border-dashed border-gray-400' : 'hover:shadow-md hover:z-30'} 
                                        ${isSyncing ? 'ring-2 ring-yellow-400 ring-offset-1 z-50 pointer-events-none' : ''}
                                     `} 
                                     style={{ top: `${top}px`, height: `${height - 2}px`, zIndex: isBeingDragged ? 40 : 10, ...inlineStyle }}
                                   >
                                      {isSyncing && (
                                         <div className="absolute inset-0 bg-yellow-50/20 backdrop-blur-[1px] flex items-center justify-center z-50 rounded-md">
                                            <RefreshCw className="w-3 h-3 text-yellow-600 animate-spin" />
                                         </div>
                                      )}
                                      
                                      {isBlocked ? (
                                         <div className="flex flex-col items-center justify-center h-full">
                                            <Ban size={12} className="mb-0.5 opacity-70"/>
                                            <span className="font-bold text-[9px] uppercase tracking-wide truncate w-full text-center">{apt.clientName}</span>
                                         </div>
                                      ) : (
                                        <>
                                          <div className="flex items-center gap-1 font-bold mb-0.5">
                                              {stf && <img src={stf.avatar} className="w-3 h-3 rounded-full" title={stf.name}/>}
                                              <span className="truncate">{apt.time}</span>
                                          </div>
                                          <div className="font-semibold truncate leading-tight">{apt.clientName}</div>
                                        </>
                                      )}
                                   </div>
                                 );
                              })}
                           </div>
                       </div>
                   );
               })}
             </div>
          )}

          {/* ================== LIST VIEW ================== */}
          {viewMode === 'list' && (
             <div className="p-4 max-w-3xl mx-auto">
                 {viewAppointments.length === 0 ? (
                     <div className="flex flex-col items-center justify-center py-16 text-gray-400">
                         <CalendarIcon size={48} className="mb-4 opacity-20" />
                         <p className="text-lg font-medium">No hay citas para este día</p>
                         <button onClick={() => setAptModalOpen(true)} className="mt-4 text-blue-600 dark:text-blue-400 hover:underline text-sm">Programar una cita</button>
                     </div>
                 ) : (
                     <div className="space-y-3">
                         {viewAppointments.sort((a: Appointment, b: Appointment) => a.time.localeCompare(b.time)).map((apt: Appointment) => {
                             const service = services.find((s: Service) => s.id === apt.serviceId);
                             const stf = staff.find((s: Staff) => s.id === apt.staffId);
                             const { className: styleClass, style: inlineStyle } = getAppointmentStyle(apt);
                             const isSyncing = syncingAppointmentId === apt.id;
                             const isBlocked = apt.status === 'blocked';
                             
                             return (
                                 <div 
                                    key={apt.id} 
                                    onClick={() => { setEditingApt(apt); setAptModalOpen(true); }} 
                                    className={`
                                        flex flex-col sm:flex-row sm:items-center p-4 rounded-lg border shadow-sm cursor-pointer 
                                        transition-all hover:shadow-md ${styleClass} 
                                        bg-opacity-40 bg-white dark:bg-opacity-20
                                        ${isSyncing ? 'ring-2 ring-yellow-400 ring-offset-1 pointer-events-none' : ''}
                                    `} 
                                    style={inlineStyle}
                                 >
                                     <div className="flex items-center gap-4 mb-2 sm:mb-0 sm:w-32 flex-shrink-0">
                                         <div className={`text-lg font-bold text-gray-800 dark:text-gray-100`}>{apt.time}</div>
                                         <div className="text-xs opacity-75 px-1.5 py-0.5 rounded border border-current">{apt.duration}m</div>
                                     </div>
                                     
                                     {isBlocked ? (
                                         <div className="flex-1 flex items-center gap-2">
                                              <Ban size={20} className="text-gray-500"/>
                                              <div>
                                                  <div className="font-bold text-gray-800 dark:text-gray-200">BLOQUEO DE HORARIO</div>
                                                  <div className="text-sm text-gray-500">{apt.clientName}</div>
                                              </div>
                                         </div>
                                     ) : (
                                         <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
                                             <div>
                                                 <div className="font-bold text-gray-900 dark:text-white text-base">{apt.clientName}</div>
                                                 <div className="text-xs opacity-80 flex items-center gap-1">
                                                     <Briefcase size={10} /> {service?.name}
                                                 </div>
                                             </div>
                                             <div className="flex items-center gap-2">
                                                 {stf && (
                                                     <div className="flex items-center gap-2 bg-white/50 dark:bg-gray-700/50 px-2 py-1 rounded-full">
                                                         <img src={stf.avatar} className="w-5 h-5 rounded-full" />
                                                         <span className="text-xs font-medium truncate max-w-[100px]">{stf.name}</span>
                                                     </div>
                                                 )}
                                                 {apt.googleEventId && <img src="https://upload.wikimedia.org/wikipedia/commons/a/a5/Google_Calendar_icon_%282020%29.svg" className="w-4 h-4 ml-auto sm:ml-0" title="Sincronizado"/>}
                                                 {isSyncing && <RefreshCw className="w-4 h-4 text-yellow-600 animate-spin ml-2" />}
                                             </div>
                                         </div>
                                     )}
                                     
                                     <div className="mt-3 sm:mt-0 sm:ml-4 flex items-center justify-end">
                                         <span className="text-xs font-bold uppercase tracking-wider opacity-70 border px-2 py-1 rounded-md border-current">{apt.status}</span>
                                     </div>
                                 </div>
                             );
                         })}
                     </div>
                 )}
             </div>
          )}

       </div>
    </div>
  );
};
