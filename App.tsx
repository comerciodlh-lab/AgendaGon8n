import React, { useState, useMemo, useEffect } from 'react';
import { 
  Calendar as CalendarIcon, Users, Settings, Plus, Trash2, 
  X, LogOut, RefreshCw, PieChart, ChevronLeft, 
  ChevronRight, Menu, CheckCircle, Home, Moon, Sun, Search, AlertTriangle, CloudOff, RefreshCcw, UserPlus
} from 'lucide-react';

import { Appointment, Staff, Service, CompanyConfig, User, AppointmentStatus, Client } from './types';
import { MOCK_APPOINTMENTS, MOCK_SERVICES, MOCK_STAFF, DEFAULT_CONFIG, THEME_CLASSES, MOCK_CLIENTS } from './constants';
import { Modal } from './components/Modal';
import { mockGoogleAuth, syncWithGoogleCalendar, deleteFromGoogleCalendar, updateGoogleCalendarEvent, initGoogleClient, googleLogin, googleLogout, restoreGoogleSession } from './services/googleService';
import { triggerN8nWebhook } from './services/n8nService';
import { db } from './services/db';
import { authService, supabaseAuth } from './services/auth';
import { generateTimeSlots } from './utils';

// Shared Components & Skeletons
import { LoginScreen, MiniCalendar, AppointmentForm, ServiceForm, StaffForm, SuccessToast, ConfirmationModal, CommandPalette, ClientForm } from './components/SharedComponents';
import { DashboardSkeleton, AgendaSkeleton } from './components/SkeletonLoaders';
import { ChatWidget } from './components/ChatWidget'; // Import Chat Widget

// Views
import { DashboardView } from './views/DashboardView';
import { AgendaView } from './views/AgendaView';
import { ClientsView } from './views/ClientsView';
import { ReportsPanel } from './views/ReportsPanel';
import { AdminPanel } from './views/AdminPanel';

function useStickyState<T>(key: string, defaultValue: T): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => {
    if (typeof window !== 'undefined') {
      const stickyValue = window.localStorage.getItem(key);
      return stickyValue !== null ? JSON.parse(stickyValue) : defaultValue;
    }
    return defaultValue;
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(key, JSON.stringify(value));
    }
  }, [key, value]);

  return [value, setValue];
}

interface SyncErrorState {
  operation: 'create' | 'update' | 'delete' | 'drop';
  appointment: Appointment;
  originalAppointment?: Appointment; // For revert
  error: Error;
}

export default function App() {
  const [config, setConfig] = useStickyState<CompanyConfig>('agenda_config', DEFAULT_CONFIG);
  const [appointments, setAppointments] = useStickyState<Appointment[]>('agenda_appointments', MOCK_APPOINTMENTS);
  const [staff, setStaff] = useStickyState<Staff[]>('agenda_staff', MOCK_STAFF);
  const [services, setServices] = useStickyState<Service[]>('agenda_services', MOCK_SERVICES);
  const [clients, setClients] = useStickyState<Client[]>('agenda_clients', MOCK_CLIENTS);

  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<User>(MOCK_STAFF[0]); 
  const [currentDate, setCurrentDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [selectedStaffId, setSelectedStaffId] = useState<string>('all');
  const [agendaStatusFilter, setAgendaStatusFilter] = useState<'all' | AppointmentStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSidebarOpen, setSidebarOpen] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false); 
  const [activeTab, setActiveTab] = useState<'dashboard' | 'agenda' | 'reports' | 'clients'>('dashboard');
  const [toast, setToast] = useState({ show: false, message: '' });
  
  // Modals
  const [isAptModalOpen, setAptModalOpen] = useState(false);
  const [isAdminModalOpen, setAdminModalOpen] = useState(false);
  const [editingApt, setEditingApt] = useState<Appointment | null>(null);
  const [newAptSlot, setNewAptSlot] = useState<{time: string, date: string, staffId?: string} | null>(null);
  const [isServiceModalOpen, setServiceModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<Service | null>(null);
  const [isStaffModalOpen, setStaffModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<Staff | null>(null);
  const [isClientModalOpen, setClientModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);

  const [isGoogleAuthenticated, setGoogleAuthenticated] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  
  // Command Palette State
  const [isCommandPaletteOpen, setCommandPaletteOpen] = useState(false);

  // Optimistic UI State
  const [syncingAppointmentId, setSyncingAppointmentId] = useState<string | null>(null);
  
  // Delete Modal State
  const [deleteModal, setDeleteModal] = useState<{ isOpen: boolean, aptId: string | null }>({ isOpen: false, aptId: null });

  // Sync Error Handling State
  const [syncError, setSyncError] = useState<SyncErrorState | null>(null);

  // Apply Dark Mode Class to HTML body
  useEffect(() => {
      if (config.darkMode) {
          document.documentElement.classList.add('dark');
      } else {
          document.documentElement.classList.remove('dark');
      }
  }, [config.darkMode]);

  // Global Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Toggle Command Palette (Cmd+K or Ctrl+K)
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Auth State Listener
  useEffect(() => {
     if (supabaseAuth) {
         supabaseAuth.auth.getSession().then(({ data: { session } }) => {
             if (session) {
                 const role = session.user.user_metadata?.role || 'admin';
                 setCurrentUser({
                     id: session.user.id,
                     name: session.user.user_metadata.full_name || session.user.email || 'User',
                     email: session.user.email || '',
                     role: role,
                     avatar: 'https://ui-avatars.com/api/?name=' + (session.user.email),
                     phone: '',
                     enabled: true
                 });
                 setIsAuthenticated(true);
                 // Redirigir al dashboard por defecto para todos
                 setActiveTab('dashboard');
             }
         });

         const { data: { subscription } } = supabaseAuth.auth.onAuthStateChange((_event, session) => {
             if (session) {
                 const role = session.user.user_metadata?.role || 'admin';
                 setCurrentUser({
                    id: session.user.id,
                    name: session.user.user_metadata.full_name || session.user.email || 'User',
                    email: session.user.email || '',
                    role: role,
                    avatar: 'https://ui-avatars.com/api/?name=' + (session.user.email),
                    phone: '',
                    enabled: true
                 });
                 setIsAuthenticated(true);
                 setActiveTab('dashboard');
             } else {
                 setIsAuthenticated(false);
             }
         });

         return () => subscription.unsubscribe();
     }
  }, []);

  // Initialize Google Client & Attempt Silent Restore
  useEffect(() => {
    const initGoogle = async () => {
      if (config.features.googleCalendar && config.googleClientId && config.googleApiKey) {
        try {
          await initGoogleClient(config.googleApiKey, config.googleClientId);
          
          // Check if user was previously connected
          const wasConnected = localStorage.getItem('gcal_connected') === 'true';
          if (wasConnected) {
              const restored = await restoreGoogleSession();
              if (restored) {
                  setGoogleAuthenticated(true);
                  console.log("Google Session Restored");
              } else {
                  setGoogleAuthenticated(false);
                  localStorage.removeItem('gcal_connected');
              }
          }
        } catch (e) {
          console.error("Google Init Error:", e);
        }
      }
    };
    initGoogle();
  }, [config.features.googleCalendar, config.googleClientId, config.googleApiKey]);

  // REALTIME DB SUBSCRIPTION
  useEffect(() => {
    if (isAuthenticated) {
      const subscription = db.appointments.subscribe(() => {
         showToast("Datos actualizados desde API externa");
         db.appointments.list().then(setAppointments);
      });
      return () => subscription.unsubscribe();
    }
  }, [isAuthenticated]);

  // Load Data Effect
  useEffect(() => {
    if (isAuthenticated) {
      const loadData = async () => {
        setIsLoading(true);
        // Simulate slight delay to show skeleton
        await new Promise(r => setTimeout(r, 800)); 
        try {
          const [cfgData, aptData, staffData, svcData, clientData] = await Promise.all([
            db.config.get(),
            db.appointments.list(),
            db.staff.list(),
            db.services.list(),
            db.clients.list()
          ]);
          setConfig(cfgData);
          setAppointments(aptData);
          setStaff(staffData);
          setServices(svcData);
          setClients(clientData);
        } catch (error) {
          console.error("Error loading data:", error);
        } finally {
          setIsLoading(false);
        }
      };
      loadData();
    }
  }, [isAuthenticated]);

  const handleLogout = async () => {
      await authService.signOut();
      setIsAuthenticated(false);
      // Reset local mock states for clean slate
      setCurrentUser(MOCK_STAFF[0]);
      setActiveTab('dashboard'); // Reset tab for next login attempt
  };

  const theme = THEME_CLASSES[config.theme as keyof typeof THEME_CLASSES];
  
  const timeSlots = useMemo(() => generateTimeSlots(config.startHour, config.endHour), [config.startHour, config.endHour]);

  const showToast = (message: string) => { setToast({ show: false, message: '' }); setTimeout(() => { setToast({ show: true, message }); setTimeout(() => setToast(prev => ({ ...prev, show: false })), 3500); }, 50); };
  
  // --- ROLE BASED ACCESS PROTECTION ---
  const handleUpdateConfig = async (newConfig: CompanyConfig) => { 
      if (currentUser.role !== 'admin') {
          showToast("Permiso denegado: Solo administradores");
          return;
      }
      setConfig(newConfig); 
      await db.config.save(newConfig); 
  };
  
  const handleResetData = () => { 
      if (currentUser.role !== 'admin') return;
      if (window.confirm("¿Estás seguro? Esto borrará toda la configuración y datos guardados, restaurando los valores de fábrica.")) { localStorage.clear(); window.location.reload(); } 
  };
  
  const handleDateChange = (days: number) => { const date = new Date(currentDate + 'T00:00:00'); date.setDate(date.getDate() + days); setCurrentDate(date.toISOString().split('T')[0]); };
  const handleSetToday = () => { const today = new Date().toISOString().split('T')[0]; setCurrentDate(today); };
  
  const handleAppointmentDrop = async (e: React.DragEvent, targetTime: string, targetStaffId: string, targetDate: string) => { 
    e.preventDefault(); 
    const appointmentId = e.dataTransfer.getData("appointmentId"); 
    if (!appointmentId) return; 
    const appointment = appointments.find(a => a.id === appointmentId); 
    if (!appointment) return; 
    if (appointment.date === targetDate && appointment.time === targetTime && appointment.staffId === targetStaffId) return; 
    
    // Optimistic Update
    const updatedApt = { ...appointment, time: targetTime, staffId: targetStaffId, date: targetDate }; 
    setAppointments(prev => prev.map(a => a.id === appointmentId ? updatedApt : a)); 
    setSyncingAppointmentId(updatedApt.id);

    try {
        if (config.features.googleCalendar && isGoogleAuthenticated && updatedApt.googleEventId) {
             await updateGoogleCalendarEvent(updatedApt, config.companyName);
        }
        await db.appointments.update(updatedApt);
        // N8n Trigger (Rescheduled)
        triggerN8nWebhook(updatedApt, 'appointment.updated', config, services, staff);
        showToast("Cita reprogramada"); 
    } catch (error) {
         console.error("Sync failed", error);
         setSyncError({
             operation: 'drop',
             appointment: updatedApt,
             originalAppointment: appointment,
             error: error as Error
         });
    } finally {
        setSyncingAppointmentId(null);
    }
  };

  const requestDeleteAppointment = (id: string) => {
    setDeleteModal({ isOpen: true, aptId: id });
  };

  const confirmDeleteAppointment = async () => {
    const id = deleteModal.aptId;
    if (!id) return;
    const apt = appointments.find(a => a.id === id);
    if (!apt) return;
    setAppointments(prev => prev.filter(a => a.id !== id)); 
    setDeleteModal({ isOpen: false, aptId: null });
    setAptModalOpen(false); 
    try {
        if (apt?.googleEventId && config.features.googleCalendar && isGoogleAuthenticated) {
            await deleteFromGoogleCalendar(apt.googleEventId);
        }
        await db.appointments.delete(id);
        triggerN8nWebhook(apt, 'appointment.cancelled', config, services, staff);
        showToast("Cita eliminada correctamente"); 
    } catch (error) {
        setAppointments(prev => [...prev, apt]); 
        setSyncError({
            operation: 'delete',
            appointment: apt,
            error: error as Error
        });
    }
  };

  const handleSaveAppointment = async (data: Partial<Appointment>, shouldSyncGoogle: boolean) => { 
    if (data.id) { 
        // UPDATE
        const updatedApt = { ...data } as Appointment; 
        const originalApt = appointments.find(a => a.id === data.id);
        setAppointments(prev => prev.map(a => a.id === data.id ? updatedApt : a)); 
        setAptModalOpen(false); 
        setSyncingAppointmentId(updatedApt.id);
        try {
            // Google Calendar Logic
            if (config.features.googleCalendar && isGoogleAuthenticated && shouldSyncGoogle) {
                if (updatedApt.googleEventId) {
                    if (updatedApt.status === 'cancelled') {
                         await deleteFromGoogleCalendar(updatedApt.googleEventId);
                         updatedApt.googleEventId = undefined;
                    } else {
                         await updateGoogleCalendarEvent(updatedApt, config.companyName);
                    }
                } else if (updatedApt.status === 'confirmed' || updatedApt.status === 'pending') {
                    // Create new if enabled but ID missing
                    const gId = await syncWithGoogleCalendar(updatedApt, config.companyName);
                    updatedApt.googleEventId = gId;
                }
            } else if (!shouldSyncGoogle && updatedApt.googleEventId && isGoogleAuthenticated) {
                 // User unchecked sync, remove from Google?
                 // Optional: await deleteFromGoogleCalendar(updatedApt.googleEventId); updatedApt.googleEventId = undefined;
            }

            await db.appointments.update(updatedApt);
            const eventType = updatedApt.status === 'cancelled' ? 'appointment.cancelled' : 'appointment.updated';
            triggerN8nWebhook(updatedApt, eventType, config, services, staff);
            showToast("Cita actualizada exitosamente"); 
        } catch (e) {
            setSyncError({
                operation: 'update',
                appointment: updatedApt,
                originalAppointment: originalApt,
                error: e as Error
            });
        } finally {
            setSyncingAppointmentId(null);
        }
    } else { 
        // CREATE
        const newApt: Appointment = { ...data, id: Math.random().toString(36).substr(2, 9), status: data.status || 'confirmed', price: data.price || 0, duration: data.duration || 30 } as Appointment; 
        setAppointments(prev => [...prev, newApt]); 
        setAptModalOpen(false); 
        setSyncingAppointmentId(newApt.id);
        try {
            if (config.features.googleCalendar && isGoogleAuthenticated && shouldSyncGoogle && (newApt.status === 'confirmed' || newApt.status === 'pending')) { 
                const gId = await syncWithGoogleCalendar(newApt, config.companyName); 
                newApt.googleEventId = gId; 
            } 
            await db.appointments.create(newApt);
            triggerN8nWebhook(newApt, 'appointment.created', config, services, staff);
            showToast("Nueva cita creada exitosamente"); 
        } catch (e) {
            setSyncError({
                operation: 'create',
                appointment: newApt,
                error: e as Error
            });
        } finally {
            setSyncingAppointmentId(null);
        }
    } 
    setEditingApt(null); setNewAptSlot(null); 
  };

  const handleResolveSyncError = async (resolution: 'retry' | 'ignore' | 'cancel') => {
      if (!syncError) return;
      const { operation, appointment, originalAppointment } = syncError;
      setSyncError(null); 
      setSyncingAppointmentId(appointment.id);
      try {
          if (resolution === 'cancel') {
              if (operation === 'create') {
                  setAppointments(prev => prev.filter(a => a.id !== appointment.id));
              } else if ((operation === 'update' || operation === 'drop') && originalAppointment) {
                  setAppointments(prev => prev.map(a => a.id === appointment.id ? originalAppointment : a));
              }
              showToast("Operación cancelada");
              return;
          }
          if (resolution === 'ignore') {
             await (operation === 'create' ? db.appointments.create(appointment) : db.appointments.update(appointment));
             showToast("Guardado localmente (Sin sincronización)");
             return;
          }
          if (resolution === 'retry') {
             if (operation === 'delete') await confirmDeleteAppointment();
             else if (operation === 'drop') {
                 if (config.features.googleCalendar && isGoogleAuthenticated && appointment.googleEventId) await updateGoogleCalendarEvent(appointment, config.companyName);
                 await db.appointments.update(appointment);
                 showToast("Sincronización exitosa");
             } else await handleSaveAppointment(appointment, true);
          }
      } catch (e) {
          if (resolution === 'retry') setSyncError({ ...syncError, error: e as Error });
      } finally {
          setSyncingAppointmentId(null);
      }
  };

  const handleSaveService = async (serviceData: Partial<Service>) => { 
    if (currentUser.role !== 'admin') { showToast("Solo administradores pueden editar servicios"); return; }
    let savedService: Service; 
    if (editingService) { savedService = { ...editingService, ...serviceData } as Service; setServices(prev => prev.map(s => s.id === editingService.id ? savedService : s)); showToast("Servicio actualizado"); } 
    else { savedService = { ...serviceData, id: `svc_${Date.now()}`, active: true } as Service; setServices(prev => [...prev, savedService]); showToast("Nuevo servicio creado"); } 
    setServiceModalOpen(false); setEditingService(null); await db.services.save(savedService); 
  };

  const handleSaveStaff = async (staffData: Partial<Staff>) => { 
    if (currentUser.role !== 'admin') { showToast("Solo administradores pueden gestionar personal"); return; }
    let savedStaff: Staff; 
    if (editingStaff) { 
        savedStaff = { ...editingStaff, ...staffData } as Staff; 
        setStaff(prev => prev.map(s => s.id === editingStaff.id ? savedStaff : s)); 
        showToast("Información del empleado actualizada"); 
    } else { 
        // Use uploaded avatar if present, otherwise default
        const avatar = staffData.avatar || 'https://picsum.photos/200';
        savedStaff = { 
            ...staffData, 
            id: `st_${Date.now()}`, 
            role: 'staff', 
            enabled: true, 
            active: true, 
            avatar: avatar 
        } as Staff; 
        setStaff(prev => [...prev, savedStaff]); 
        showToast("Nuevo empleado registrado"); 
    } 
    setStaffModalOpen(false); setEditingStaff(null); await db.staff.save(savedStaff); 
  };

  // CLIENT MANAGEMENT
  const handleSaveClient = async (clientData: Partial<Client>, updateAppointments: boolean = false) => {
     let savedClient: Client;
     if (editingClient) {
        // Update existing
        savedClient = { ...editingClient, ...clientData } as Client;
        setClients(prev => prev.map(c => c.id === editingClient.id ? savedClient : c));
        
        // Optional: Update appointments associated with this client
        if (updateAppointments) {
             const cleanPhone = editingClient.phone ? editingClient.phone.replace(/\D/g, '') : '';
             const matchingAppointments = appointments.filter(a => {
                const aPhone = a.clientPhone ? a.clientPhone.replace(/\D/g, '') : '';
                return (aPhone && aPhone === cleanPhone) || (a.clientName === editingClient.name);
             });
             
             if (matchingAppointments.length > 0) {
                 const updatedApts = appointments.map(a => {
                     const aPhone = a.clientPhone ? a.clientPhone.replace(/\D/g, '') : '';
                     if ((aPhone && aPhone === cleanPhone) || (a.clientName === editingClient.name)) {
                         return { 
                             ...a, 
                             clientName: savedClient.name, 
                             clientPhone: savedClient.phone,
                             clientEmail: savedClient.email
                         };
                     }
                     return a;
                 });
                 setAppointments(updatedApts);
                 // Note: Ideally we batch update DB, but for now we update state for UI responsiveness
                 // In a real app, this would be a bulk DB update
             }
        }
        showToast("Cliente actualizado");
     } else {
        // Create new
        savedClient = { ...clientData, id: `cl_${Date.now()}` } as Client;
        setClients(prev => [...prev, savedClient]);
        showToast("Cliente registrado");
     }
     await db.clients.save(savedClient);
     setEditingClient(null);
  };

  const handleToggleGoogleConnect = async () => {
    if (isGoogleAuthenticated) { 
        if (window.confirm('¿Deseas desconectar Google Calendar?')) { 
            googleLogout(); 
            setGoogleAuthenticated(false); 
            localStorage.removeItem('gcal_connected');
            showToast("Cuenta de Google desconectada"); 
        } 
    } else { 
        try { 
            // Check for credentials first
            if (!config.googleClientId || !config.googleApiKey) { 
                const success = await mockGoogleAuth(); 
                if(success) { 
                    setGoogleAuthenticated(true); 
                    showToast("Conectado a Google (Simulación)"); 
                } 
            } else { 
                // We assume initGoogleClient was called by the useEffect when config changed
                // so we just try to login directly to avoid popup blocking
                const success = await googleLogin(); 
                if (success) { 
                    setGoogleAuthenticated(true); 
                    localStorage.setItem('gcal_connected', 'true');
                    showToast("Conectado exitosamente a Google Calendar"); 
                } 
            } 
        } catch (e) { 
            console.error(e);
            showToast("Error: Revisa la consola o las claves API"); 
        } 
    }
  };

  const handleGoogleSync = async () => { 
    setIsSyncing(true); 
    try { if (!isGoogleAuthenticated) { await handleToggleGoogleConnect(); } else { const unSynced = appointments.filter(a => !a.googleEventId && (a.status === 'confirmed' || a.status === 'pending')); let count = 0; for (const apt of unSynced) { const gId = await syncWithGoogleCalendar(apt, config.companyName); const updatedApt = { ...apt, googleEventId: gId }; setAppointments(prev => prev.map(a => a.id === apt.id ? updatedApt : a)); await db.appointments.update(updatedApt); count++; } showToast(`Sincronización completada: ${count} eventos creados`); } } catch (e) { showToast("Error durante la sincronización"); } finally { setIsSyncing(false); } 
  };

  const getDeleteMessage = () => {
    if (!deleteModal.aptId) return '';
    const apt = appointments.find(a => a.id === deleteModal.aptId);
    if (apt?.status === 'cancelled') return "Esta cita ya está cancelada. ¿Estás seguro de que deseas eliminarla permanentemente del historial?";
    return "¿Estás seguro de que deseas eliminar esta cita permanentemente? Esta acción no se puede deshacer.";
  };

  // Command Palette Actions - Filtered by Role
  const commandActions = [
    { id: 'new-apt', label: 'Nueva Cita', icon: Plus, action: () => { setEditingApt(null); setNewAptSlot(null); setAptModalOpen(true); }, shortcut: 'N' },
    { id: 'new-client', label: 'Nuevo Cliente', icon: UserPlus, action: () => { setEditingClient(null); setClientModalOpen(true); } },
    { id: 'go-dashboard', label: 'Ir a Inicio', icon: Home, action: () => setActiveTab('dashboard') },
    { id: 'go-agenda', label: 'Ir a Agenda', icon: CalendarIcon, action: () => setActiveTab('agenda') },
    { id: 'go-clients', label: 'Ir a Clientes', icon: Users, action: () => setActiveTab('clients') },
    ...(currentUser.role === 'admin' && config.features.reports ? [{ id: 'go-reports', label: 'Ir a Reportes', icon: PieChart, action: () => setActiveTab('reports') }] : []),
    { id: 'toggle-theme', label: `Cambiar a modo ${config.darkMode ? 'claro' : 'oscuro'}`, icon: config.darkMode ? Sun : Moon, action: () => handleUpdateConfig({...config, darkMode: !config.darkMode}) },
    { id: 'search-client', label: 'Buscar Cliente...', icon: Search, action: () => { setActiveTab('clients'); setTimeout(() => document.querySelector<HTMLInputElement>('input[placeholder="Buscar cliente..."]')?.focus(), 100); } },
    ...(currentUser.role === 'admin' ? [{ id: 'open-settings', label: 'Configuración', icon: Settings, action: () => setAdminModalOpen(true) }] : [])
  ];

  const getBrandingClasses = () => {
      const size = config.brandingSize || 'small';
      switch(size) {
          case 'medium': return { logo: 'w-10 h-10', text: 'text-xl' };
          case 'large': return { logo: 'w-12 h-12', text: 'text-2xl' };
          default: return { logo: 'w-8 h-8', text: 'text-lg' };
      }
  };
  const brandClasses = getBrandingClasses();

  // AI Agent Action Handler
  const handleAIAction = (action: any) => {
      if (action.type === 'OPEN_APPOINTMENT_MODAL') {
          // Pre-fill modal data from AI
          if (action.data) {
             const { serviceId, staffId, date, time } = action.data;
             setNewAptSlot({ 
                date: date || currentDate, 
                time: time || '09:00',
                staffId: staffId
             });
             // We can also set defaults for the form if we passed more detailed state
             // For now, setNewAptSlot is enough to trigger the modal with basic pre-fill
             setAptModalOpen(true);
          } else {
             setAptModalOpen(true);
          }
      }
  };

  if (!isAuthenticated) return <LoginScreen staff={staff} onLogin={(user: User) => { 
      setCurrentUser(user); 
      setIsAuthenticated(true); 
      setActiveTab('dashboard'); // Redirect to Dashboard for everyone
  }} />;

  return (
    <div className="flex h-screen w-full bg-gray-100 dark:bg-gray-900 overflow-hidden text-gray-800 dark:text-gray-100 font-sans transition-colors duration-200">
      {isMobileMenuOpen && <div className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm md:hidden" onClick={() => setIsMobileMenuOpen(false)} />}
      
      {/* Sidebar */}
      <aside className={`fixed md:static inset-y-0 left-0 z-50 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 transition-transform duration-300 flex flex-col shadow-xl md:shadow-none h-full ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'} ${isSidebarOpen ? 'w-72' : 'w-20'}`}>
        <div className={`p-4 min-h-16 h-auto flex items-center ${isSidebarOpen ? 'justify-between' : 'justify-center'} border-b border-gray-100 dark:border-gray-700`}>
          {isSidebarOpen && (
              <div className="flex items-center gap-3 overflow-hidden">
                  {config.logoUrl ? <img src={config.logoUrl} alt="Logo" className={`${brandClasses.logo} object-contain rounded-md transition-all`} /> : <div className={`${brandClasses.logo} rounded-md ${theme.bg} flex items-center justify-center text-white font-bold transition-all`}>{config.companyName.charAt(0)}</div>}
                  <div className={`font-bold ${brandClasses.text} ${theme.text} dark:text-gray-100 truncate leading-tight transition-all`}>{config.companyName}</div>
              </div>
          )}
          {!isSidebarOpen && (config.logoUrl ? <img src={config.logoUrl} alt="Logo" className="w-8 h-8 object-contain" /> : <div className={`w-8 h-8 rounded-md ${theme.bg} flex items-center justify-center text-white font-bold`}>{config.companyName.charAt(0)}</div>)}
          <button onClick={() => setSidebarOpen(!isSidebarOpen)} className="hidden md:block p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-md text-gray-500 dark:text-gray-400 transition-colors">{isSidebarOpen ? <ChevronLeft size={20} /> : <ChevronRight size={20} />}</button>
          <button onClick={() => setIsMobileMenuOpen(false)} className="md:hidden p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-md text-gray-500"><X size={20} /></button>
        </div>
        <div className="flex-1 py-4 space-y-2 px-3 overflow-y-auto custom-scrollbar">
          {(isSidebarOpen || window.innerWidth < 768) && <div className="mb-6 rounded-xl overflow-hidden border border-gray-200 dark:border-gray-700 shadow-sm"><MiniCalendar currentDate={currentDate} setCurrentDate={setCurrentDate} setActiveTab={setActiveTab} appointments={appointments} config={config} /></div>}
          <div className="space-y-1">
            <p className={`px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2 ${!isSidebarOpen && 'hidden'}`}>Menu</p>
            <button onClick={() => { setActiveTab('dashboard'); setIsMobileMenuOpen(false); }} className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 active:scale-95 ${activeTab === 'dashboard' ? `${theme.bg} text-white shadow-md` : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700'}`}><Home size={20} />{isSidebarOpen && <span className="font-medium">Inicio</span>}</button>
            <button onClick={() => { setActiveTab('agenda'); setIsMobileMenuOpen(false); }} className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 active:scale-95 ${activeTab === 'agenda' ? `${theme.bg} text-white shadow-md` : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700'}`}><CalendarIcon size={20} />{isSidebarOpen && <span className="font-medium">Agenda</span>}</button>
            <button onClick={() => { setActiveTab('clients'); setIsMobileMenuOpen(false); }} className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 active:scale-95 ${activeTab === 'clients' ? `${theme.bg} text-white shadow-md` : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700'}`}><Users size={20} />{isSidebarOpen && <span className="font-medium">Clientes</span>}</button>
            {config.features.reports && currentUser.role === 'admin' && <button onClick={() => { setActiveTab('reports'); setIsMobileMenuOpen(false); }} className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 active:scale-95 ${activeTab === 'reports' ? `${theme.bg} text-white shadow-md` : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700'}`}><PieChart size={20} />{isSidebarOpen && <span className="font-medium">Reportes</span>}</button>}
            {currentUser.role === 'admin' && <button onClick={() => { setAdminModalOpen(true); setIsMobileMenuOpen(false); }} className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 active:scale-95 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700`}><Settings size={20} />{isSidebarOpen && <span className="font-medium">Configuración</span>}</button>}
          </div>
        </div>
        <div className="p-4 border-t border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-900"><div className={`flex items-center gap-3 ${!isSidebarOpen && 'justify-center'}`}><div className="relative"><img src={currentUser.avatar} alt="Avatar" className="w-10 h-10 rounded-full border-2 border-white dark:border-gray-700 shadow-sm" /><div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-white dark:border-gray-700 rounded-full"></div></div>{isSidebarOpen && <div className="overflow-hidden"><p className="text-sm font-bold text-gray-700 dark:text-gray-300 truncate">{currentUser.name}</p><button onClick={handleLogout} className={`text-xs font-medium ${theme.text} hover:underline flex items-center gap-1`}><LogOut size={10}/> Cerrar Sesión</button></div>}</div></div>
      </aside>
      
      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden bg-gray-50/50 dark:bg-gray-900/50 relative">
        <header className="h-16 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between px-4 md:px-6 shadow-sm z-40 sticky top-0 transition-colors">
           <div className="flex items-center gap-4"><button onClick={() => setIsMobileMenuOpen(true)} className="md:hidden p-2 -ml-2 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-md"><Menu size={24} /></button>{config.logoUrl && <img src={config.logoUrl} alt="Logo" className="w-8 h-8 object-contain hidden sm:block" />}<h1 className="text-lg md:text-xl font-bold text-gray-800 dark:text-gray-100 capitalize flex items-center gap-2 truncate">{activeTab === 'dashboard' ? 'Resumen del Día' : activeTab === 'agenda' ? 'Agenda' : activeTab === 'clients' ? 'Gestión de Clientes' : 'Reportes'}</h1></div>
           <div className="flex items-center gap-2 md:gap-3">
              {config.features.googleCalendar && (
                <button
                  onClick={handleGoogleSync}
                  disabled={isSyncing}
                  className={`flex items-center gap-2 px-3 py-2 text-xs md:text-sm font-medium border rounded-md transition-all active:scale-95 shadow-sm ${isSyncing ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-800' : isGoogleAuthenticated ? 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 border-green-200 dark:border-green-800 hover:bg-gray-50 dark:hover:bg-gray-700' : 'bg-white dark:bg-gray-800 text-gray-500 dark:text-gray-400 border-gray-200 dark:border-gray-700 hover:text-gray-700 dark:hover:text-gray-200 hover:border-gray-300'}`}
                  title={isGoogleAuthenticated ? "Sincronizar calendario" : "Click para conectar Google Calendar"}
                >
                  {isSyncing ? (<><RefreshCw className="w-3.5 h-3.5 animate-spin" /><span className="hidden sm:inline">Sincronizando...</span></>) : isGoogleAuthenticated ? (<><span className="relative flex h-2 w-2"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span><span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span></span><span className="hidden sm:inline">Conectado</span><div className="w-px h-3 bg-gray-300 dark:bg-gray-600 mx-0.5 hidden sm:block"></div><RefreshCw className="w-3.5 h-3.5 text-gray-400 hover:text-gray-600" /></>) : (<><div className="w-2 h-2 rounded-full bg-gray-300 dark:bg-gray-600"></div><span className="hidden sm:inline">Desconectado</span><div className="w-px h-3 bg-gray-300 dark:bg-gray-600 mx-0.5 hidden sm:block"></div><span className="font-semibold text-blue-600 dark:text-blue-400 ml-1">Conectar</span></>)}
                </button>
              )}
              <button onClick={() => setCommandPaletteOpen(true)} className="hidden md:flex items-center gap-2 px-3 py-2 text-sm text-gray-500 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-md hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors" title="Comandos (Cmd+K)">
                 <Search size={16} /> <span className="text-xs font-mono bg-white dark:bg-gray-600 border border-gray-200 dark:border-gray-500 rounded px-1">Cmd+K</span>
              </button>
              <button 
                  onClick={() => { setEditingApt(null); setNewAptSlot(null); setAptModalOpen(true); }} 
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-white shadow-md transition-all transform active:scale-95 hover:shadow-lg hover:scale-105 ${theme.bg} ${theme.hover}`} 
                  title="Agendar Cita"
                  style={{ touchAction: 'manipulation' }}
              >
                  <Plus size={20} strokeWidth={2.5} />
                  <span className="hidden sm:inline font-bold">Nueva Cita</span>
              </button>
           </div>
        </header>
        <div className="flex-1 p-2 md:p-6 overflow-hidden relative">
           {isLoading ? (
             <div className="animate-in fade-in duration-500 h-full">
               {activeTab === 'dashboard' && <DashboardSkeleton />}
               {activeTab === 'agenda' && <AgendaSkeleton />}
               {(activeTab === 'clients' || activeTab === 'reports') && <AgendaSkeleton />}
             </div>
           ) : (
             <div className="h-full">
                {activeTab === 'dashboard' && <DashboardView appointments={appointments} staff={staff} config={config} currentUser={currentUser} setCurrentDate={setCurrentDate} setActiveTab={setActiveTab} />}
                {activeTab === 'agenda' && <AgendaView currentDate={currentDate} handleDateChange={handleDateChange} setCurrentDate={setCurrentDate} handleSetToday={handleSetToday} searchQuery={searchQuery} setSearchQuery={setSearchQuery} selectedStaffId={selectedStaffId} setSelectedStaffId={setSelectedStaffId} agendaStatusFilter={agendaStatusFilter} setAgendaStatusFilter={setAgendaStatusFilter} staff={staff} timeSlots={timeSlots} services={services} config={config} setNewAptSlot={setNewAptSlot} setAptModalOpen={setAptModalOpen} handleAppointmentDrop={handleAppointmentDrop} setEditingApt={setEditingApt} appointments={appointments} syncingAppointmentId={syncingAppointmentId} />}
                {activeTab === 'clients' && <ClientsView appointments={appointments} config={config} services={services} clients={clients} setEditingClient={setEditingClient} setClientModalOpen={setClientModalOpen} currentUser={currentUser} />}
                {activeTab === 'reports' && <ReportsPanel appointments={appointments} services={services} staff={staff} config={config} />}
             </div>
           )}
        </div>
      </main>

      {/* MOBILE BOTTOM NAVIGATION BAR */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 flex justify-around items-center h-16 z-50 shadow-lg pb-safe">
        <button onClick={() => setActiveTab('dashboard')} className={`flex flex-col items-center justify-center w-full h-full space-y-1 ${activeTab === 'dashboard' ? 'text-blue-600 dark:text-blue-400' : 'text-gray-500 dark:text-gray-400'}`}><Home size={24} strokeWidth={activeTab === 'dashboard' ? 2.5 : 2} /><span className="text-[10px] font-medium">Inicio</span></button>
        <button onClick={() => setActiveTab('agenda')} className={`flex flex-col items-center justify-center w-full h-full space-y-1 ${activeTab === 'agenda' ? 'text-blue-600 dark:text-blue-400' : 'text-gray-500 dark:text-gray-400'}`}><CalendarIcon size={24} strokeWidth={activeTab === 'agenda' ? 2.5 : 2} /><span className="text-[10px] font-medium">Agenda</span></button>
        <button onClick={() => setActiveTab('clients')} className={`flex flex-col items-center justify-center w-full h-full space-y-1 ${activeTab === 'clients' ? 'text-blue-600 dark:text-blue-400' : 'text-gray-500 dark:text-gray-400'}`}><Users size={24} strokeWidth={activeTab === 'clients' ? 2.5 : 2} /><span className="text-[10px] font-medium">Clientes</span></button>
        {config.features.reports && currentUser.role === 'admin' && (<button onClick={() => setActiveTab('reports')} className={`flex flex-col items-center justify-center w-full h-full space-y-1 ${activeTab === 'reports' ? 'text-blue-600 dark:text-blue-400' : 'text-gray-500 dark:text-gray-400'}`}><PieChart size={24} strokeWidth={activeTab === 'reports' ? 2.5 : 2} /><span className="text-[10px] font-medium">Reportes</span></button>)}
      </div>

      {/* Mobile Floating Action Button (FAB) for New Appointment */}
      <button
          onClick={() => { setEditingApt(null); setNewAptSlot(null); setAptModalOpen(true); }}
          className={`md:hidden fixed bottom-20 right-4 z-[60] w-14 h-14 rounded-full shadow-xl shadow-blue-900/20 flex items-center justify-center text-white transition-all duration-200 active:scale-90 hover:scale-105 hover:shadow-2xl ${theme.bg}`}
          aria-label="Nueva Cita"
          style={{ touchAction: 'manipulation' }}
      >
          <Plus size={32} strokeWidth={2.5} />
      </button>

      <SuccessToast show={toast.show} message={toast.message} />
      
      {/* AI Chat Widget - Only if enabled */}
      {config.features.aiAgent && (
          <ChatWidget 
              context={{ 
                  services, 
                  staff, 
                  appointments, 
                  config 
              }} 
              onAction={handleAIAction}
          />
      )}

      {/* Modals & Overlays */}
      <CommandPalette isOpen={isCommandPaletteOpen} onClose={() => setCommandPaletteOpen(false)} actions={commandActions} />
      <ConfirmationModal isOpen={deleteModal.isOpen} onClose={() => setDeleteModal({ isOpen: false, aptId: null })} onConfirm={confirmDeleteAppointment} title="Eliminar Cita" message={getDeleteMessage()} isDestructive={true} />
      {syncError && (<Modal isOpen={!!syncError} onClose={() => handleResolveSyncError('cancel')} title="Error de Sincronización" size="sm"><div className="flex flex-col items-center text-center p-2"><div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center mb-4 text-red-600"><AlertTriangle size={24} /></div><h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">No se pudo conectar con Google</h3><p className="text-sm text-gray-500 dark:text-gray-400 mb-6">{syncError.error.message || "Ocurrió un error inesperado al intentar sincronizar el calendario."}</p><div className="w-full space-y-2"><button onClick={() => handleResolveSyncError('retry')} className="w-full flex items-center justify-center gap-2 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium transition-colors"><RefreshCcw size={16} /> Reintentar</button><button onClick={() => handleResolveSyncError('ignore')} className="w-full flex items-center justify-center gap-2 py-2.5 bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-medium transition-colors"><CloudOff size={16} /> Guardar solo localmente</button><button onClick={() => handleResolveSyncError('cancel')} className="w-full py-2.5 text-gray-500 hover:text-gray-700 text-sm font-medium transition-colors">Cancelar operación</button></div></div></Modal>)}
      <Modal isOpen={isAptModalOpen} onClose={() => setAptModalOpen(false)} title={editingApt ? "Editar Cita" : "Agendar Nueva Cita"} size="lg"><AppointmentForm editingApt={editingApt} newAptSlot={newAptSlot} currentDate={currentDate} selectedStaffId={selectedStaffId} staff={staff} services={services} config={config} setAptModalOpen={setAptModalOpen} handleSaveAppointment={handleSaveAppointment} requestDeleteAppointment={requestDeleteAppointment} isGoogleAuthenticated={isGoogleAuthenticated} onToggleGoogleAuth={handleToggleGoogleConnect} appointments={appointments} timeSlots={timeSlots} clients={clients} currentUser={currentUser}/><div className="mt-6 pt-4 border-t border-gray-100 dark:border-gray-700 flex justify-between items-center bg-gray-50 dark:bg-gray-800 -mx-6 -mb-6 p-4 px-6 rounded-b-xl"><div className="text-xs text-gray-500 dark:text-gray-400">ID: {editingApt?.id}</div><div className="flex gap-4 items-center">{editingApt?.googleEventId && <span className="text-xs text-green-600 flex items-center gap-1 font-medium px-2 py-1 bg-green-50 rounded border border-green-100"><img src="https://upload.wikimedia.org/wikipedia/commons/a/a5/Google_Calendar_icon_%282020%29.svg" className="w-3 h-3"/> Sincronizado</span>}{editingApt && <button onClick={() => requestDeleteAppointment(editingApt.id)} className="text-red-600 hover:text-red-800 text-sm font-medium flex items-center gap-1 hover:bg-red-50 dark:hover:bg-red-900/20 px-3 py-1.5 rounded transition-all active:scale-95"><Trash2 size={16} /> Eliminar Cita</button>}</div></div></Modal>
      <Modal isOpen={isAdminModalOpen} onClose={() => setAdminModalOpen(false)} title="Panel de Configuración" size="xl" noPadding={true}>{currentUser.role === 'admin' ? (<AdminPanel config={config} handleUpdateConfig={handleUpdateConfig} handleResetData={handleResetData} isGoogleAuthenticated={isGoogleAuthenticated} setGoogleAuthenticated={setGoogleAuthenticated} showToast={showToast} staff={staff} setStaff={setStaff} services={services} setServices={setServices} setEditingStaff={setEditingStaff} setStaffModalOpen={setStaffModalOpen} setEditingService={setEditingService} setServiceModalOpen={setServiceModalOpen} appointments={appointments} />) : (<div className="flex flex-col items-center justify-center h-96 text-center p-8"><div className="bg-red-100 p-4 rounded-full mb-4"><Trash2 className="w-8 h-8 text-red-600" /></div><h3 className="text-xl font-bold text-gray-800 mb-2">Acceso Denegado</h3><p className="text-gray-500">No tienes permisos de administrador para ver esta sección.</p><button onClick={() => setAdminModalOpen(false)} className="mt-6 px-4 py-2 bg-gray-200 text-gray-800 rounded-lg text-sm font-medium hover:bg-gray-300">Cerrar</button></div>)}</Modal>
      <Modal isOpen={isServiceModalOpen} onClose={() => setServiceModalOpen(false)} title={editingService ? "Editar Servicio" : "Nuevo Servicio"} size="md"><ServiceForm editingService={editingService} setServiceModalOpen={setServiceModalOpen} handleSaveService={handleSaveService} config={config} /></Modal>
      <Modal isOpen={isStaffModalOpen} onClose={() => setStaffModalOpen(false)} title={editingStaff ? "Editar Empleado" : "Nuevo Empleado"} size="md"><StaffForm editingStaff={editingStaff} setStaffModalOpen={setStaffModalOpen} handleSaveStaff={handleSaveStaff} config={config} /></Modal>
      <Modal isOpen={isClientModalOpen} onClose={() => setClientModalOpen(false)} title={editingClient ? "Editar Cliente" : "Nuevo Cliente"} size="md"><ClientForm editingClient={editingClient} setClientModalOpen={setClientModalOpen} handleSaveClient={handleSaveClient} config={config} /></Modal>
    </div>
  );
}