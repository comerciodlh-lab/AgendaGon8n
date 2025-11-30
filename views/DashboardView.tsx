
import React, { useMemo, useState, useEffect } from 'react';
import { Timer, CheckCircle, ArrowRight, Activity, DollarSign, TrendingUp } from 'lucide-react';
import { Appointment, Staff, CompanyConfig, User } from '../types';
import { THEME_CLASSES } from '../constants';
import { formatDateES, formatCurrency } from '../utils';

export const DashboardView = ({ appointments, staff, config, currentUser, setCurrentDate, setActiveTab }: any) => {
    const theme = THEME_CLASSES[config.theme as keyof typeof THEME_CLASSES];
    const todayStr = new Date().toISOString().split('T')[0];
    
    // Filter logic: If admin, show all. If staff, show only theirs.
    const myAppointments = useMemo(() => {
        let apts = appointments.filter((a: Appointment) => a.date === todayStr);
        if (currentUser.role !== 'admin') {
            apts = apts.filter((a: Appointment) => a.staffId === currentUser.id);
        }
        return apts;
    }, [appointments, currentUser, todayStr]);

    // Stats Logic
    const stats = useMemo(() => {
        const total = myAppointments.length;
        const pending = myAppointments.filter((a: Appointment) => a.status === 'pending' || a.status === 'confirmed').length;
        const completed = myAppointments.filter((a: Appointment) => a.status === 'completed').length;
        const revenue = myAppointments.reduce((acc: number, curr: Appointment) => acc + (curr.status !== 'cancelled' ? curr.price : 0), 0);
        return { total, pending, completed, revenue };
    }, [myAppointments]);

    // Next Appointment Logic
    const nextAppointment = useMemo(() => {
        const now = new Date();
        const currentTimeStr = now.toTimeString().slice(0, 5);
        
        // Sort by time
        const sorted = [...myAppointments]
            .filter((a: Appointment) => a.status !== 'cancelled' && a.status !== 'completed')
            .sort((a, b) => a.time.localeCompare(b.time));
        
        return sorted.find(a => a.time > currentTimeStr);
    }, [myAppointments]);

    // Countdown Timer
    const [timeLeft, setTimeLeft] = useState('');

    useEffect(() => {
        if (!nextAppointment) {
            setTimeLeft('');
            return;
        }
        const updateTimer = () => {
            const now = new Date();
            const [hours, minutes] = nextAppointment.time.split(':').map(Number);
            const aptTime = new Date();
            aptTime.setHours(hours, minutes, 0, 0);
            
            const diffMs = aptTime.getTime() - now.getTime();
            if (diffMs <= 0) {
                setTimeLeft('Ahora');
            } else {
                const diffMins = Math.floor(diffMs / 60000);
                const h = Math.floor(diffMins / 60);
                const m = diffMins % 60;
                if (h > 0) setTimeLeft(`${h}h ${m}m`);
                else setTimeLeft(`${m} min`);
            }
        };
        
        updateTimer();
        const interval = setInterval(updateTimer, 60000); // Update every minute
        return () => clearInterval(interval);
    }, [nextAppointment]);

    // Occupancy Logic
    const occupancyPercentage = useMemo(() => {
        if (myAppointments.length === 0) return 0;
        const totalOpenMinutes = (config.endHour - config.startHour) * 60;
        const bookedMinutes = myAppointments.reduce((acc: number, curr: Appointment) => acc + curr.duration, 0);
        return Math.min(100, Math.round((bookedMinutes / totalOpenMinutes) * 100));
    }, [myAppointments, config]);

    return (
        <div className="p-6 space-y-6 max-w-5xl mx-auto">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-bold text-gray-800 dark:text-gray-100">Hola, {currentUser.name.split(' ')[0]} 👋</h2>
                    <p className="text-gray-500 dark:text-gray-400 text-sm capitalize">{formatDateES(todayStr)}</p>
                </div>
                <div className="flex items-center gap-2 bg-white dark:bg-gray-800 px-3 py-1.5 rounded-full shadow-sm border border-gray-100 dark:border-gray-700">
                   <div className={`w-2 h-2 rounded-full ${stats.pending > 0 ? 'bg-green-500 animate-pulse' : 'bg-gray-300'}`}></div>
                   <span className="text-xs font-medium text-gray-600 dark:text-gray-300">{stats.pending} Citas pendientes hoy</span>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Main Card: Next Appointment */}
                <div className="lg:col-span-2 bg-gradient-to-br from-gray-900 to-gray-800 dark:from-gray-800 dark:to-gray-900 rounded-2xl p-6 text-white shadow-xl relative overflow-hidden border border-gray-800">
                    <div className="absolute top-0 right-0 p-32 bg-white opacity-5 rounded-full transform translate-x-10 -translate-y-10"></div>
                    
                    {nextAppointment ? (
                        <div className="relative z-10">
                             <div className="flex justify-between items-start mb-6">
                                <div>
                                    <div className="flex items-center gap-2 mb-1">
                                        <Timer className="w-4 h-4 text-blue-300" />
                                        <span className="text-blue-200 text-sm font-medium uppercase tracking-wide">Próxima Cita</span>
                                    </div>
                                    <h3 className="text-3xl font-bold">{nextAppointment.time}</h3>
                                    <p className="text-gray-400 text-sm mt-1">Faltan <span className="text-white font-bold">{timeLeft}</span></p>
                                </div>
                                <div className="bg-white/10 backdrop-blur-md p-3 rounded-xl border border-white/10">
                                    <div className="text-center">
                                        <span className="block text-2xl font-bold">{nextAppointment.clientName.charAt(0)}</span>
                                    </div>
                                </div>
                             </div>
                             
                             <div className="space-y-3 bg-white/5 p-4 rounded-xl border border-white/5 mb-6">
                                <div className="flex items-center justify-between">
                                    <span className="text-gray-400 text-sm">Cliente</span>
                                    <span className="font-medium">{nextAppointment.clientName}</span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className="text-gray-400 text-sm">Servicio</span>
                                    <span className="font-medium text-blue-200">Consulta / Servicio</span>
                                </div>
                             </div>

                             <button 
                                onClick={() => { setCurrentDate(todayStr); setActiveTab('agenda'); }}
                                className="w-full py-3 bg-white text-gray-900 font-bold rounded-xl hover:bg-gray-100 transition-colors active:scale-95 flex items-center justify-center gap-2"
                             >
                                Ver en Agenda <ArrowRight size={18}/>
                             </button>
                        </div>
                    ) : (
                        <div className="relative z-10 h-full flex flex-col justify-center items-center text-center py-8">
                            <div className="bg-white/10 p-4 rounded-full mb-4">
                                <CheckCircle className="w-8 h-8 text-green-400" />
                            </div>
                            <h3 className="text-xl font-bold mb-2">¡Todo listo por hoy!</h3>
                            <p className="text-gray-400 text-sm mb-6 max-w-xs">No tienes más citas programadas para el resto del día.</p>
                            <button 
                                onClick={() => { setCurrentDate(todayStr); setActiveTab('agenda'); }}
                                className="px-6 py-2 bg-white/10 border border-white/20 text-white font-medium rounded-lg hover:bg-white/20 transition-all"
                            >
                                Ver Agenda Completa
                            </button>
                        </div>
                    )}
                </div>

                {/* Side Stats Column */}
                <div className="flex flex-col gap-6">
                    {/* Mini Stats */}
                    <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-700 transition-colors">
                        <h4 className="text-gray-500 dark:text-gray-400 text-xs font-bold uppercase mb-4 flex items-center gap-2"><Activity size={14}/> Resumen del Día</h4>
                        <div className="grid grid-cols-2 gap-4">
                             <div className="bg-blue-50 dark:bg-blue-900/20 p-3 rounded-xl">
                                 <span className="block text-2xl font-bold text-blue-700 dark:text-blue-400">{stats.total}</span>
                                 <span className="text-xs text-blue-600 dark:text-blue-300 font-medium">Citas Totales</span>
                             </div>
                             <div className="bg-purple-50 dark:bg-purple-900/20 p-3 rounded-xl">
                                 <span className="block text-2xl font-bold text-purple-700 dark:text-purple-400">{stats.completed}</span>
                                 <span className="text-xs text-purple-600 dark:text-purple-300 font-medium">Completadas</span>
                             </div>
                             <div className="col-span-2 bg-green-50 dark:bg-green-900/20 p-3 rounded-xl flex justify-between items-center">
                                 <div>
                                     <span className="block text-xl font-bold text-green-700 dark:text-green-400">{formatCurrency(stats.revenue, config.currency)}</span>
                                     <span className="text-xs text-green-600 dark:text-green-300 font-medium">Ingresos Estimados</span>
                                 </div>
                                 <div className="bg-green-100 dark:bg-green-800 p-2 rounded-full"><DollarSign size={16} className="text-green-600 dark:text-green-200"/></div>
                             </div>
                        </div>
                    </div>

                    {/* Occupancy Chart */}
                    <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-700 flex-1 flex flex-col justify-center transition-colors">
                        <div className="flex justify-between items-end mb-2">
                            <div>
                                <h4 className="text-gray-500 dark:text-gray-400 text-xs font-bold uppercase flex items-center gap-2"><TrendingUp size={14}/> Ocupación</h4>
                                <span className="text-3xl font-bold text-gray-800 dark:text-gray-100">{occupancyPercentage}%</span>
                            </div>
                            <span className="text-xs text-gray-400 mb-1">de tu tiempo disponible</span>
                        </div>
                        <div className="w-full bg-gray-100 dark:bg-gray-700 rounded-full h-4 overflow-hidden">
                            <div 
                                className={`h-full rounded-full transition-all duration-1000 ease-out ${occupancyPercentage > 90 ? 'bg-red-500' : occupancyPercentage > 70 ? 'bg-orange-500' : 'bg-blue-500'}`} 
                                style={{ width: `${occupancyPercentage}%` }}
                            ></div>
                        </div>
                        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                             <div className="p-2 rounded-lg bg-gray-50 dark:bg-gray-700/50 border border-gray-100 dark:border-gray-700">
                                 <span className="block text-xs text-gray-400">Inicio</span>
                                 <span className="text-xs font-bold text-gray-700 dark:text-gray-300">{config.startHour}:00</span>
                             </div>
                             <div className="p-2 rounded-lg bg-gray-50 dark:bg-gray-700/50 border border-gray-100 dark:border-gray-700">
                                 <span className="block text-xs text-gray-400">Fin</span>
                                 <span className="text-xs font-bold text-gray-700 dark:text-gray-300">{config.endHour}:00</span>
                             </div>
                             <div className="p-2 rounded-lg bg-gray-50 dark:bg-gray-700/50 border border-gray-100 dark:border-gray-700">
                                 <span className="block text-xs text-gray-400">Libre</span>
                                 <span className="text-xs font-bold text-gray-700 dark:text-gray-300">{100 - occupancyPercentage}%</span>
                             </div>
                        </div>
                        
                        <button 
                            onClick={() => { setCurrentDate(todayStr); setActiveTab('agenda'); }}
                            className="mt-4 w-full py-2 text-sm text-blue-600 dark:text-blue-400 font-medium hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors flex items-center justify-center gap-1 group"
                        >
                            Ver todas las citas <ArrowRight size={14} className="transition-transform group-hover:translate-x-1"/>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
