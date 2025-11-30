import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  ChevronLeft, ChevronRight, User as UserIcon, Lock, Loader2, ArrowRight, AlertCircle, Briefcase, Plus,
  Check, Mail, MessageSquare, MessageCircle, Trash2, Search, Calendar, Moon, Sun, Monitor, Shield, LogIn, RefreshCw, Clock,
  ChevronDown, ChevronUp, UserPlus, History, Minus, Delete, Ban, LockKeyhole, Camera, Upload, Edit, StickyNote, Calculator, Keyboard, Star, Smartphone
} from 'lucide-react';
import { Appointment, Service, Staff, CompanyConfig, Client } from '../types';
import { THEME_CLASSES } from '../constants';
import { formatCurrency, formatDateES } from '../utils';
import { authService, supabaseAuth } from '../services/auth';

// --- Reusable Form Components for Inline Validation ---

// Use type intersection instead of interface extension for better compatibility
type FormInputProps = React.ComponentPropsWithoutRef<'input'> & {
  label: string;
  error?: string;
  icon?: React.ReactNode;
}

const FormInput = ({ label, error, icon, className = "", ...props }: FormInputProps) => (
  <div className={`w-full ${className}`}>
    <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
    <div className="relative">
      {icon && (
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
          {icon}
        </div>
      )}
      <input 
        className={`block w-full rounded-xl shadow-sm text-base py-3 px-4 border transition-colors focus:ring-2 focus:ring-offset-0 outline-none ${
          error 
            ? 'border-red-300 text-red-900 placeholder-red-300 focus:border-red-500 focus:ring-red-200' 
            : 'border-gray-300 focus:border-blue-500 focus:ring-blue-100'
        } ${icon ? 'pl-10' : ''}`}
        {...props}
      />
    </div>
    {error && (
      <p className="mt-1 text-xs text-red-600 flex items-center gap-1 animate-in slide-in-from-top-1 duration-200">
        <AlertCircle size={12} /> {error}
      </p>
    )}
  </div>
);

type FormSelectProps = React.ComponentPropsWithoutRef<'select'> & {
  label: string;
  error?: string;
  children: React.ReactNode;
}

const FormSelect = ({ label, error, children, className = "", ...props }: FormSelectProps) => (
  <div className={`w-full ${className}`}>
    <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
    <div className="relative">
      <select 
        className={`block w-full rounded-xl shadow-sm text-base py-3 px-4 pr-8 border transition-colors focus:ring-2 focus:ring-offset-0 outline-none appearance-none bg-white ${
          error 
            ? 'border-red-300 text-red-900 focus:border-red-500 focus:ring-red-200' 
            : 'border-gray-300 focus:border-blue-500 focus:ring-blue-100'
        }`}
        {...props}
      >
        {children}
      </select>
      <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-gray-500">
        <ChevronDown size={16} />
      </div>
    </div>
    {error && (
      <p className="mt-1 text-xs text-red-600 flex items-center gap-1 animate-in slide-in-from-top-1 duration-200">
        <AlertCircle size={12} /> {error}
      </p>
    )}
  </div>
);

// --- Touch Optimized Components ---

const TouchNumpad = ({ onInput, onDelete, onClose }: { onInput: (n: string) => void, onDelete: () => void, onClose: () => void }) => {
  const nums = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
  return (
    <div className="absolute top-full left-0 z-50 mt-1 w-64 bg-white rounded-xl shadow-xl border border-gray-200 p-2 animate-in fade-in zoom-in-95">
      <div className="grid grid-cols-3 gap-2">
        {nums.map(n => (
          <button key={n} type="button" onClick={() => onInput(n)} className="h-12 bg-gray-50 hover:bg-blue-50 text-xl font-bold rounded-lg text-gray-700 active:scale-95 transition-transform border border-gray-100 shadow-sm">
            {n}
          </button>
        ))}
        <button type="button" onClick={onClose} className="h-12 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold rounded-lg active:scale-95 transition-transform shadow-sm">OK</button>
        <button type="button" onClick={() => onInput('0')} className="h-12 bg-gray-50 hover:bg-blue-50 text-xl font-bold rounded-lg text-gray-700 active:scale-95 transition-transform border border-gray-100 shadow-sm">0</button>
        <button type="button" onClick={onDelete} className="h-12 bg-red-50 hover:bg-red-100 text-red-500 rounded-lg flex items-center justify-center active:scale-95 transition-transform border border-red-100 shadow-sm">
          <Delete size={20} />
        </button>
      </div>
    </div>
  );
};

const TouchKeyboard = ({ onInput, onDelete, onClose }: { onInput: (c: string) => void, onDelete: () => void, onClose: () => void }) => {
  const rows = [
    ['Q','W','E','R','T','Y','U','I','O','P'],
    ['A','S','D','F','G','H','J','K','L','Ñ'],
    ['Z','X','C','V','B','N','M']
  ];
  return (
    <div className="absolute top-full left-0 z-[60] mt-1 w-[95vw] sm:w-[500px] bg-white rounded-xl shadow-xl border border-gray-200 p-2 animate-in fade-in zoom-in-95">
      <div className="flex flex-col gap-1.5">
        {rows.map((row, i) => (
          <div key={i} className="flex justify-center gap-1">
            {row.map(char => (
               <button key={char} type="button" onClick={() => onInput(char)} className="h-10 w-[9%] sm:w-10 bg-gray-50 hover:bg-blue-50 text-sm sm:text-base font-bold rounded-lg text-gray-700 active:scale-95 transition-transform border border-gray-200 shadow-sm">
                 {char}
               </button>
            ))}
          </div>
        ))}
        <div className="flex gap-1 mt-1 px-1">
           <button type="button" onClick={() => onInput(' ')} className="flex-1 h-10 bg-gray-50 hover:bg-blue-50 font-bold rounded-lg shadow-sm text-gray-700 active:scale-95 transition-transform border border-gray-200 text-xs">ESPACIO</button>
           <button type="button" onClick={onDelete} className="w-16 h-10 bg-red-50 hover:bg-red-100 text-red-500 rounded-lg shadow-sm flex items-center justify-center active:scale-95 transition-transform border border-red-100">
             <Delete size={20} />
           </button>
           <button type="button" onClick={onClose} className="w-16 h-10 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg shadow-sm text-xs active:scale-95 transition-transform">OK</button>
        </div>
      </div>
    </div>
  );
};

const NumberStepper = ({ label, value, onChange, step = 1, min = 0, format = (v:number)=>v, disabled = false }: any) => (
  <div className="w-full">
    <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
    <div className="flex items-center">
      <button 
        type="button" 
        disabled={disabled || value <= min}
        onClick={() => onChange(Math.max(min, value - step))}
        className="w-12 h-12 flex items-center justify-center bg-gray-100 rounded-l-xl border border-gray-300 text-gray-600 hover:bg-gray-200 active:bg-gray-300 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <Minus size={20} />
      </button>
      <div className="flex-1 h-12 flex items-center justify-center border-t border-b border-gray-300 bg-white font-bold text-gray-800">
         {format(value)}
      </div>
      <button 
        type="button" 
        disabled={disabled}
        onClick={() => onChange(value + step)}
        className="w-12 h-12 flex items-center justify-center bg-gray-100 rounded-r-xl border border-gray-300 text-gray-600 hover:bg-gray-200 active:bg-gray-300 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <Plus size={20} />
      </button>
    </div>
  </div>
);

// --- End Reusable Components ---

export const AnimatedCheckIcon = () => (
  <svg className="w-6 h-6 text-white animate-check-circle" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" className="animate-check-stroke" />
  </svg>
);

export const SuccessToast = ({ show, message }: { show: boolean, message: string }) => (
  <div className={`fixed bottom-6 right-6 bg-gray-900 text-white px-6 py-3 rounded-lg shadow-2xl flex items-center gap-3 transition-all duration-500 z-[70] transform ${show ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-10 scale-95 pointer-events-none'}`}>
    <div className="bg-green-500 rounded-full p-1 flex items-center justify-center w-8 h-8">
      {show && <AnimatedCheckIcon />}
    </div>
    <span className="font-medium">{message}</span>
  </div>
);

export const ConfirmationModal = ({ isOpen, onClose, onConfirm, title, message, confirmText = "Eliminar", cancelText = "Cancelar", isDestructive = false }: any) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm transition-opacity" onClick={onClose}></div>
      
      {/* Modal Content */}
      <div className="relative bg-white dark:bg-gray-800 rounded-xl shadow-2xl max-w-sm w-full p-6 transform transition-all scale-100 border border-gray-100 dark:border-gray-700">
         <div className={`flex items-center justify-center w-12 h-12 mx-auto rounded-full mb-4 ${isDestructive ? 'bg-red-100 text-red-600' : 'bg-blue-100 text-blue-600'}`}>
            {isDestructive ? <Trash2 className="w-6 h-6" /> : <AlertCircle className="w-6 h-6" />}
         </div>
         
         <h3 className="text-lg font-bold text-center text-gray-900 dark:text-white mb-2">
           {title}
         </h3>
         
         <p className="text-sm text-gray-500 dark:text-gray-400 text-center mb-6 leading-relaxed">
           {message}
         </p>
         
         <div className="flex gap-3">
             <button 
               onClick={onClose} 
               className="flex-1 px-4 py-2.5 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-600 font-medium text-sm transition-colors"
             >
               {cancelText}
             </button>
             <button 
               onClick={onConfirm} 
               className={`flex-1 px-4 py-2.5 rounded-lg text-white font-medium text-sm shadow-sm transition-transform active:scale-95 ${isDestructive ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'}`}
             >
               {confirmText}
             </button>
         </div>
      </div>
    </div>
  );
};

export const CommandPalette = ({ isOpen, onClose, actions }: { isOpen: boolean, onClose: () => void, actions: { id: string, label: string, icon: any, action: () => void, shortcut?: string }[] }) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const filteredActions = actions.filter(action => 
    action.label.toLowerCase().includes(query.toLowerCase())
  );

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
      setQuery('');
      setActiveIndex(0);
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;
      
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex(prev => (prev + 1) % filteredActions.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex(prev => (prev - 1 + filteredActions.length) % filteredActions.length);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (filteredActions[activeIndex]) {
          filteredActions[activeIndex].action();
          onClose();
        }
      } else if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, filteredActions, activeIndex, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center pt-[20vh] px-4">
      <div className="absolute inset-0 bg-black/20 backdrop-blur-sm transition-opacity" onClick={onClose} />
      
      <div className="relative w-full max-w-lg bg-white dark:bg-gray-800 rounded-xl shadow-2xl ring-1 ring-black/5 overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-center px-4 border-b border-gray-100 dark:border-gray-700">
          <Search className="w-5 h-5 text-gray-400" />
          <input
            ref={inputRef}
            type="text"
            className="w-full px-4 py-4 bg-transparent border-0 focus:ring-0 text-gray-900 dark:text-gray-100 placeholder-gray-400 text-lg outline-none"
            placeholder="¿Qué quieres hacer?"
            value={query}
            onChange={e => { setQuery(e.target.value); setActiveIndex(0); }}
          />
          <div className="text-xs text-gray-400 border border-gray-200 dark:border-gray-600 rounded px-1.5 py-0.5">ESC</div>
        </div>
        
        <div className="max-h-[60vh] overflow-y-auto py-2">
          {filteredActions.length === 0 ? (
            <div className="px-4 py-8 text-center text-gray-500 dark:text-gray-400">
              No se encontraron resultados para "{query}"
            </div>
          ) : (
            filteredActions.map((action, index) => (
              <button
                key={action.id}
                className={`w-full text-left px-4 py-3 flex items-center gap-3 transition-colors ${
                  index === activeIndex 
                    ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 border-l-4 border-blue-500' 
                    : 'text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700/50 border-l-4 border-transparent'
                }`}
                onClick={() => { action.action(); onClose(); }}
                onMouseEnter={() => setActiveIndex(index)}
              >
                <div className={`p-2 rounded-lg ${index === activeIndex ? 'bg-blue-100 dark:bg-blue-800' : 'bg-gray-100 dark:bg-gray-700'}`}>
                   <action.icon size={18} />
                </div>
                <div className="flex-1 font-medium">{action.label}</div>
                {action.shortcut && (
                  <span className="text-xs text-gray-400 font-mono bg-gray-100 dark:bg-gray-700 px-1.5 py-0.5 rounded">
                    {action.shortcut}
                  </span>
                )}
              </button>
            ))
          )}
        </div>
        <div className="bg-gray-50 dark:bg-gray-900/50 px-4 py-2 text-xs text-gray-400 flex justify-between border-t border-gray-100 dark:border-gray-700">
             <span>Usar <strong>↑</strong> <strong>↓</strong> para navegar</span>
             <span><strong>↵</strong> para seleccionar</span>
        </div>
      </div>
    </div>
  );
};

export const CurrentTimeIndicator = ({ startHour, pixelsPerMinute = 80/30 }: { startHour: number, pixelsPerMinute?: number }) => {
  const [top, setTop] = useState<number | null>(null);

  useEffect(() => {
    const updatePosition = () => {
      const now = new Date();
      const currentMinutes = now.getHours() * 60 + now.getMinutes();
      const startMinutes = startHour * 60;
      
      // Calculate position
      const offset = (currentMinutes - startMinutes) * pixelsPerMinute;
      
      // Only show if within viewable area (approx)
      if (offset >= 0) {
        setTop(offset);
      } else {
        setTop(null);
      }
    };

    updatePosition();
    const interval = setInterval(updatePosition, 60000); // Update every minute
    return () => clearInterval(interval);
  }, [startHour, pixelsPerMinute]);

  if (top === null) return null;

  return (
    <div 
      className="absolute left-0 right-0 z-20 flex items-center pointer-events-none"
      style={{ top: `${top}px` }}
    >
      <div className="w-2 h-2 rounded-full bg-red-500 -ml-1"></div>
      <div className="h-[2px] bg-red-500 flex-1 opacity-60"></div>
    </div>
  );
};

// ==========================================================
// LOGIN SCREEN: Soporte Multi-Tenant & SaaS
// ==========================================================

export const LoginScreen = ({ onLogin, staff = [] }: { onLogin: (user: Staff) => void, staff?: Staff[] }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [formData, setFormData] = useState({ email: '', password: '', name: '' });
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [demoMode, setDemoMode] = useState(!supabaseAuth); // Fallback to demo if no Supabase

  // Mock Login Data
  const [selectedUser, setSelectedUser] = useState<string>('');
  
  // Initialize mock selection
  useEffect(() => {
    if (demoMode && staff && staff.length > 0 && !selectedUser) {
        const admin = staff.find(s => s.role === 'admin');
        setSelectedUser(admin ? admin.id : staff[0].id);
    }
  }, [staff, demoMode]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
        if (demoMode) {
             // Mock Logic
             await new Promise(resolve => setTimeout(resolve, 600)); 
             const user = staff.find(s => s.id === selectedUser);
             if (user) {
                const isValid = (user.role === 'admin' && formData.password === 'admin') || (user.role === 'staff' && (formData.password === '1234' || formData.password === 'admin'));
                if (isValid) onLogin(user);
                else setError('Contraseña incorrecta (Demo: admin / 1234)');
             } else {
               setError('Usuario no encontrado');
             }
        } else {
             // Supabase Logic
             if (mode === 'login') {
                 const { user } = await authService.signIn(formData.email, formData.password);
                 if (user) {
                     // Transform Supabase User to App Staff Type
                     const appUser: Staff = {
                         id: user.id,
                         name: user.user_metadata?.full_name || formData.email.split('@')[0],
                         email: user.email || '',
                         phone: '',
                         role: 'admin', // First user is admin by default in this flow
                         avatar: 'https://ui-avatars.com/api/?name=' + (user.email || 'User'),
                         enabled: true,
                         active: true
                     };
                     onLogin(appUser);
                 }
             } else {
                 const { user } = await authService.signUp(formData.email, formData.password, formData.name);
                 if (user) {
                     alert("Registro exitoso. Por favor revisa tu correo para confirmar (si está habilitado) o inicia sesión.");
                     setMode('login');
                 }
             }
        }
    } catch (err: any) {
        setError(err.message || "Error de autenticación");
    } finally {
        setIsLoading(false);
    }
  };

  const userObject = staff.find(s => s.id === selectedUser);

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8 px-4">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center">
          <div className="w-16 h-16 bg-blue-600 rounded-xl flex items-center justify-center shadow-lg transform rotate-3">
            <Briefcase className="w-8 h-8 text-white" />
          </div>
        </div>
        <h2 className="mt-6 text-center text-3xl font-extrabold text-gray-900">AgendaGo</h2>
        <p className="mt-2 text-center text-sm text-gray-600">
            {demoMode ? "Modo Demostración Local" : "Plataforma de Gestión SaaS"}
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-4 shadow-xl rounded-xl sm:px-10 border border-gray-100">
          
          {/* Toggle Login/Register if Real Auth */}
          {!demoMode && (
              <div className="flex border-b border-gray-200 mb-6">
                  <button 
                    onClick={() => { setMode('login'); setError(''); }}
                    className={`flex-1 pb-2 text-sm font-medium text-center transition-colors ${mode === 'login' ? 'border-b-2 border-blue-500 text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
                  >
                      Iniciar Sesión
                  </button>
                  <button 
                    onClick={() => { setMode('register'); setError(''); }}
                    className={`flex-1 pb-2 text-sm font-medium text-center transition-colors ${mode === 'register' ? 'border-b-2 border-blue-500 text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
                  >
                      Registrarse
                  </button>
              </div>
          )}

          <form className="space-y-6" onSubmit={handleAuth}>
            
            {demoMode ? (
                // DEMO SELECTOR
                <div>
                   <label className="block text-sm font-medium text-gray-700 mb-1">Seleccionar Usuario (Demo)</label>
                   <div className="relative">
                     <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                        <UserIcon className="h-5 w-5" />
                     </div>
                     <select 
                        value={selectedUser}
                        onChange={(e) => setSelectedUser(e.target.value)}
                        className="block w-full pl-10 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm rounded-md"
                     >
                        <optgroup label="Administradores">
                            {staff.filter(s => s.role === 'admin').map(s => (
                                <option key={s.id} value={s.id}>{s.name}</option>
                            ))}
                        </optgroup>
                        <optgroup label="Personal">
                            {staff.filter(s => s.role !== 'admin').map(s => (
                                <option key={s.id} value={s.id}>{s.name}</option>
                            ))}
                        </optgroup>
                     </select>
                   </div>
                   {userObject && (
                       <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg border border-gray-100 mt-3">
                          <img src={userObject.avatar} className="w-10 h-10 rounded-full border border-gray-200" alt="Avatar"/>
                          <div>
                             <p className="text-sm font-bold text-gray-900">{userObject.name}</p>
                             <p className="text-xs text-gray-500 capitalize">{userObject.role}</p>
                          </div>
                       </div>
                    )}
                </div>
            ) : (
                // REAL AUTH FORMS
                <>
                    {mode === 'register' && (
                        <FormInput 
                          label="Nombre Completo" 
                          value={formData.name} 
                          onChange={(e) => setFormData({...formData, name: e.target.value})} 
                          placeholder="Tu nombre o empresa"
                          required
                        />
                    )}
                    <FormInput 
                      label="Correo Electrónico" 
                      type="email"
                      value={formData.email} 
                      onChange={(e) => setFormData({...formData, email: e.target.value})} 
                      placeholder="usuario@ejemplo.com"
                      icon={<Mail className="h-5 w-5" />}
                      required
                    />
                </>
            )}

            <FormInput 
              label="Contraseña" 
              type="password"
              value={formData.password} 
              onChange={(e) => setFormData({...formData, password: e.target.value})} 
              placeholder="•••••"
              icon={<Lock className="h-5 w-5" />}
              required
            />
            
            {error && (<div className="rounded-md bg-red-50 p-4"><div className="flex"><div className="flex-shrink-0"><AlertCircle className="h-5 w-5 text-red-400" /></div><div className="ml-3"><h3 className="text-sm font-medium text-red-800">{error}</h3></div></div></div>)}
            
            <div>
              <button type="submit" disabled={isLoading} className="w-full flex justify-center py-2.5 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-all active:scale-95 disabled:opacity-70 disabled:cursor-not-allowed">
                {isLoading ? <Loader2 className="animate-spin h-5 w-5" /> : <span className="flex items-center gap-2"><LogIn size={18}/> {demoMode ? "Entrar (Demo)" : (mode === 'login' ? "Iniciar Sesión" : "Crear Cuenta")}</span>}
              </button>
            </div>
          </form>
        </div>
        
        {demoMode ? (
             <p className="mt-4 text-center text-xs text-gray-400">
                Contraseña Admin: <strong>admin</strong> | Staff: <strong>1234</strong>
                <br/>
                <span className="text-blue-400 cursor-pointer hover:underline" onClick={() => window.location.reload()}>Recargar app</span>
             </p>
        ) : (
             <p className="mt-4 text-center text-xs text-gray-400">
                Plataforma segura protegida por Supabase Auth
             </p>
        )}
      </div>
    </div>
  );
};

export const MiniCalendar = ({ currentDate, setCurrentDate, onNavigate, appointments, config }: any) => {
  const [viewDate, setViewDate] = useState(new Date(currentDate));
  const theme = THEME_CLASSES[config.theme as keyof typeof THEME_CLASSES];
  React.useEffect(() => { setViewDate(new Date(currentDate + 'T00:00:00')); }, [currentDate]);
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const firstDay = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const startDayOfWeek = firstDay.getDay(); 
  const days = [];
  for (let i = 0; i < startDayOfWeek; i++) { days.push(<div key={`empty-${i}`} className="h-8 w-8" />); }
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const isSelected = dateStr === currentDate;
    const isToday = dateStr === new Date().toISOString().split('T')[0];
    const hasAppointments = appointments.some((a: Appointment) => a.date === dateStr);
    days.push(<button key={d} onClick={() => { setCurrentDate(dateStr); onNavigate && onNavigate(dateStr); }} className={`h-8 w-8 rounded-full flex items-center justify-center text-xs relative hover:bg-gray-100 transition-all active:scale-90 ${isSelected ? `${theme.bg} text-white hover:opacity-90 hover:text-white` : 'text-gray-700'} ${isToday && !isSelected ? `text-${config.theme}-600 font-bold` : ''}`}>{d}{hasAppointments && !isSelected && <div className={`absolute bottom-1 w-1 h-1 rounded-full bg-${config.theme}-400`}></div>}</button>);
  }
  const changeMonth = (offset: number) => { setViewDate(new Date(year, month + offset, 1)); };
  const monthName = new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' }).format(viewDate);
  return (
    <div className="p-4 border-b border-gray-100"><div className="flex items-center justify-between mb-2"><button onClick={() => changeMonth(-1)} className="p-1 hover:bg-gray-100 rounded transition-all active:scale-90"><ChevronLeft size={16} /></button><span className="text-sm font-semibold capitalize">{monthName}</span><button onClick={() => changeMonth(1)} className="p-1 hover:bg-gray-100 rounded transition-all active:scale-90"><ChevronRight size={16} /></button></div><div className="grid grid-cols-7 gap-1 text-center mb-2">{['D','L','M','M','J','V','S'].map((day, i) => <div key={i} className="text-[10px] font-medium text-gray-400">{day}</div>)}</div><div className="grid grid-cols-7 gap-1 place-items-center">{days}</div></div>
  );
};

export const ClientForm = ({ editingClient, setClientModalOpen, handleSaveClient, config }: any) => {
    const [formData, setFormData] = useState<Partial<Client>>(editingClient || {
        name: '', phone: '', email: '', notes: ''
    });
    const [errors, setErrors] = useState<Record<string, string>>({});
    const theme = THEME_CLASSES[config.theme as keyof typeof THEME_CLASSES];
    const [updateHistory, setUpdateHistory] = useState(false);

    const validate = () => {
        const newErrors: Record<string, string> = {};
        if (!formData.name?.trim()) newErrors.name = 'El nombre es obligatorio';
        
        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const onSubmit = () => {
        if (validate()) {
            handleSaveClient(formData, updateHistory);
            setClientModalOpen(false);
        }
    };

    const handleInputChange = (field: string, value: any) => {
        setFormData(prev => ({ ...prev, [field]: value }));
        if (errors[field]) setErrors(prev => ({ ...prev, [field]: '' }));
    };

    return (
        <div className="space-y-4">
            <FormInput 
                label="Nombre Completo *" 
                value={formData.name} 
                onChange={e => handleInputChange('name', e.target.value)} 
                error={errors.name}
                autoFocus
                placeholder="Ej. María Gómez"
                icon={<UserIcon className="text-gray-400 w-5 h-5"/>}
            />
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormInput 
                    label="Teléfono" 
                    type="tel"
                    value={formData.phone} 
                    onChange={e => handleInputChange('phone', e.target.value)}
                    placeholder="555-0000"
                    icon={<MessageCircle className="text-gray-400 w-5 h-5"/>}
                />
                <FormInput 
                    label="Email" 
                    type="email"
                    value={formData.email} 
                    onChange={e => handleInputChange('email', e.target.value)}
                    placeholder="cliente@email.com"
                    icon={<Mail className="text-gray-400 w-5 h-5"/>}
                />
            </div>

            <div>
                 <label className="block text-sm font-medium text-gray-700 mb-1">Notas Internas</label>
                 <div className="relative">
                    <div className="absolute top-3 left-3 pointer-events-none text-gray-400">
                        <StickyNote size={18} />
                    </div>
                    <textarea 
                        className="block w-full rounded-xl shadow-sm text-sm py-3 pl-10 pr-4 border border-gray-300 focus:border-blue-500 focus:ring-blue-100 transition-colors outline-none min-h-[100px]"
                        value={formData.notes || ''}
                        onChange={e => handleInputChange('notes', e.target.value)}
                        placeholder="Preferencias, alergias, detalles importantes..."
                    />
                 </div>
            </div>

            {editingClient && (
                 <div className="bg-yellow-50 p-3 rounded-lg border border-yellow-200 flex items-start gap-3">
                     <input 
                        type="checkbox" 
                        id="updateHistory" 
                        checked={updateHistory} 
                        onChange={e => setUpdateHistory(e.target.checked)}
                        className="mt-1 rounded text-blue-600 focus:ring-blue-500"
                     />
                     <label htmlFor="updateHistory" className="text-xs text-yellow-800 cursor-pointer">
                         <strong>Actualizar historial de citas:</strong> Aplicar este cambio de nombre/email a todas las citas pasadas y futuras de este cliente.
                     </label>
                 </div>
            )}

            <div className="flex justify-end gap-2 mt-4 pt-4 border-t">
                <button onClick={() => setClientModalOpen(false)} className="px-4 py-2 text-sm border rounded-lg hover:bg-gray-50 transition-transform active:scale-95">Cancelar</button>
                <button onClick={onSubmit} className={`px-4 py-2 text-sm text-white rounded-lg shadow-sm transition-transform active:scale-95 ${theme.bg} ${theme.hover}`}>Guardar Cliente</button>
            </div>
        </div>
    );
};

export const AppointmentForm = ({ 
  editingApt, newAptSlot, currentDate, selectedStaffId, staff, services, config, 
  setAptModalOpen, handleSaveAppointment, requestDeleteAppointment, 
  isGoogleAuthenticated, onToggleGoogleAuth, appointments, timeSlots,
  clients = []
}: any) => {
  // Determine if we are editing an existing blocked slot
  const isEditingBlock = editingApt?.status === 'blocked';
  const [formType, setFormType] = useState<'appointment' | 'block'>(isEditingBlock ? 'block' : 'appointment');

  const initial: Partial<Appointment> = editingApt || { 
    clientName: '', 
    clientPhone: '', 
    clientEmail: '',
    date: newAptSlot?.date || currentDate, 
    time: newAptSlot?.time || '09:00', 
    staffId: newAptSlot?.staffId || (selectedStaffId !== 'all' ? selectedStaffId : staff[0]?.id), 
    serviceId: services[0]?.id, 
    duration: services[0]?.duration || 30, 
    price: services[0]?.price || 0, 
    status: 'confirmed' 
  };
  
  const [formData, setFormData] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showSlots, setShowSlots] = useState(false);
  const [showClientSuggestions, setShowClientSuggestions] = useState(false);
  const [showNumpad, setShowNumpad] = useState(false); 
  const [showKeyboard, setShowKeyboard] = useState(false);
  // Add Checkbox State for Sync control
  const [syncToGoogle, setSyncToGoogle] = useState(!!(isGoogleAuthenticated && config.features.googleCalendar && (editingApt ? editingApt.googleEventId : true)));

  const theme = THEME_CLASSES[config.theme as keyof typeof THEME_CLASSES];

  // Derive Unique Clients for Autocomplete
  const uniqueClients = useMemo(() => {
    const map = new Map();
    
    // Helper to normalize keys
    const getKey = (name: string, phone: string) => {
        if (phone && phone.length > 4) return phone.replace(/\D/g, '');
        return name.toLowerCase().trim();
    };

    // 1. Load from DB Clients
    if (clients) {
        clients.forEach((c: Client) => {
            const key = getKey(c.name, c.phone);
            map.set(key, { 
                name: c.name, 
                phone: c.phone || '', 
                email: c.email || '',
                notes: c.notes,
                visits: 0,
                lastVisit: null,
                type: 'db'
            });
        });
    }

    // 2. Enrich with Appointment History
    if (appointments) {
        appointments.forEach((a: Appointment) => {
            if (a.status === 'blocked' || a.status === 'cancelled') return;
            
            const key = getKey(a.clientName, a.clientPhone);
            let client = map.get(key);

            if (!client) {
                // If not in DB, create temp record from history
                client = { 
                    name: a.clientName, 
                    phone: a.clientPhone || '', 
                    email: a.clientEmail || '',
                    visits: 0,
                    lastVisit: null,
                    type: 'history'
                };
                map.set(key, client);
            }

            // Update stats
            client.visits += 1;
            if (!client.lastVisit || a.date > client.lastVisit) {
                client.lastVisit = a.date;
            }
        });
    }

    return Array.from(map.values());
  }, [appointments, clients]);

  const filteredClients = useMemo(() => {
      if (!formData.clientName) return [];
      return uniqueClients.filter((c: any) => 
          c.name.toLowerCase().includes(formData.clientName!.toLowerCase())
      ).slice(0, 5); 
  }, [uniqueClients, formData.clientName]);

  const handleSelectClient = (client: any) => {
      setFormData(prev => ({
          ...prev,
          clientName: client.name,
          clientPhone: client.phone || '',
          clientEmail: client.email || '',
          notes: client.notes || prev.notes || ''
      }));
      setShowClientSuggestions(false);
      setErrors(prev => ({ ...prev, clientName: '' }));
  };

  const validate = () => {
    const newErrors: Record<string, string> = {};
    
    if (formType === 'appointment') {
        if (!formData.clientName?.trim()) newErrors.clientName = 'El nombre del cliente es obligatorio';
        if (!formData.serviceId) newErrors.serviceId = 'Debes seleccionar un servicio';
    } else {
        if (!formData.clientName?.trim()) newErrors.clientName = 'El motivo del bloqueo es obligatorio';
    }

    if (!formData.date) newErrors.date = 'La fecha es obligatoria';
    if (!formData.time) newErrors.time = 'La hora es obligatoria';
    if (!formData.staffId) newErrors.staffId = 'Debes seleccionar un especialista';
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const onSubmit = () => {
    if (validate()) {
      const finalData = { ...formData };
      
      if (formType === 'block') {
          finalData.status = 'blocked';
          finalData.price = 0;
          finalData.serviceId = 'block';
          if (!editingApt) {
             finalData.clientPhone = '';
             finalData.clientEmail = '';
          }
      } else {
          if (finalData.status === 'blocked') finalData.status = 'confirmed';
      }

      handleSaveAppointment(finalData, syncToGoogle);
    }
  };

  const handleInputChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors(prev => ({ ...prev, [field]: '' }));
  };

  const handleNumpadInput = (n: string) => {
      const current = formData.clientPhone || '';
      handleInputChange('clientPhone', current + n);
  };

  const handleNumpadDelete = () => {
      const current = formData.clientPhone || '';
      handleInputChange('clientPhone', current.slice(0, -1));
  };

  const handleKeyboardInput = (char: string) => {
      const current = formData.clientName || '';
      handleInputChange('clientName', current + char);
      setShowClientSuggestions(true);
  };

  const handleKeyboardDelete = () => {
      const current = formData.clientName || '';
      handleInputChange('clientName', current.slice(0, -1));
  };

  const handleServiceChange = (e: React.ChangeEvent<HTMLSelectElement>) => { 
    const svc = services.find((s: Service) => s.id === e.target.value); 
    if (svc) { 
        setFormData(prev => ({ ...prev, serviceId: svc.id, duration: svc.duration, price: svc.price }));
        if (errors.serviceId) setErrors(prev => ({ ...prev, serviceId: '' }));
    } 
  };

  const availableSlots = useMemo(() => {
    if (!formData.date || !formData.staffId || !timeSlots) return [];
    
    const staffMember = staff.find((s: Staff) => s.id === formData.staffId);
    
    const toMinutes = (time: string) => {
        const [h, m] = time.split(':').map(Number);
        return h * 60 + m;
    };

    const existingApts = appointments.filter((a: Appointment) => 
        a.staffId === formData.staffId && 
        a.date === formData.date &&
        a.status !== 'cancelled' &&
        a.id !== formData.id 
    );
    
    const dateObj = new Date(formData.date);
    const dayOfWeek = dateObj.getDay(); 
    const isWorkDay = staffMember?.workDays ? staffMember.workDays.includes(dayOfWeek) : true;

    return timeSlots.map((time: string) => {
        const slotStart = toMinutes(time);
        let isWithinHours = false;
        if (staffMember) {
            const p1Start = staffMember.workStart ? toMinutes(staffMember.workStart) : 0;
            const p1End = staffMember.workEnd ? toMinutes(staffMember.workEnd) : 1440;
            if (slotStart >= p1Start && slotStart < p1End) isWithinHours = true;
            if (staffMember.workStart2 && staffMember.workEnd2) {
                const p2Start = toMinutes(staffMember.workStart2);
                const p2End = toMinutes(staffMember.workEnd2);
                if (slotStart >= p2Start && slotStart < p2End) isWithinHours = true;
            }
        } else {
             isWithinHours = true;
        }
        
        if (!isWorkDay) isWithinHours = false;

        const isOccupied = !isWithinHours || existingApts.some((a: Appointment) => {
            const aptStart = toMinutes(a.time);
            const aptEnd = aptStart + a.duration;
            return slotStart >= aptStart && slotStart < aptEnd;
        });

        return { time, occupied: isOccupied, reason: !isWithinHours ? 'closed' : 'booked' };
    });
  }, [formData.date, formData.staffId, appointments, timeSlots, formData.id, staff]);

  const isKnownClient = uniqueClients.some((c:any) => c.name.toLowerCase() === formData.clientName?.toLowerCase());
  
  const STATUS_OPTIONS = [
      { id: 'confirmed', label: 'Confirmada', bg: 'bg-green-100 text-green-700 border-green-200' },
      { id: 'pending', label: 'Pendiente', bg: 'bg-yellow-100 text-yellow-700 border-yellow-200' },
      { id: 'completed', label: 'Completada', bg: 'bg-blue-100 text-blue-700 border-blue-200' },
      { id: 'cancelled', label: 'Cancelada', bg: 'bg-red-100 text-red-700 border-red-200' },
  ];

  return (
    <div className="space-y-5">
        
        {/* Type Toggle */}
        {!editingApt && (
            <div className="flex p-1 bg-gray-100 rounded-xl mb-4">
                <button 
                    type="button"
                    onClick={() => setFormType('appointment')}
                    className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${formType === 'appointment' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                >
                    Agendar Cita
                </button>
                <button 
                    type="button"
                    onClick={() => setFormType('block')}
                    className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all flex items-center justify-center gap-2 ${formType === 'block' ? 'bg-gray-700 text-white shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                >
                    <Ban size={14}/> Bloquear Horario
                </button>
            </div>
        )}
        
        {formType === 'block' && editingApt && editingApt.status === 'blocked' && (
             <div className="bg-gray-100 p-3 rounded-lg flex items-center gap-2 text-gray-700 text-sm mb-4">
                 <LockKeyhole size={16}/> Editando Bloqueo de Horario
             </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {formType === 'appointment' ? (
                <>
                    <div className="relative z-30">
                        <FormInput 
                            label="Nombre Cliente *" 
                            value={formData.clientName} 
                            onChange={e => {
                                handleInputChange('clientName', e.target.value);
                                setShowClientSuggestions(true);
                            }}
                            onFocus={() => setShowClientSuggestions(true)}
                            onBlur={() => setTimeout(() => setShowClientSuggestions(false), 200)}
                            error={errors.clientName}
                            placeholder="Ej. Juan Pérez"
                            autoComplete="off"
                            className="pr-10"
                            icon={formData.clientName ? (isKnownClient ? <History size={16} className="text-blue-500"/> : <UserPlus size={16} className="text-green-500"/>) : undefined}
                        />
                        
                        <button
                             type="button"
                             onClick={() => setShowKeyboard(!showKeyboard)}
                             className="absolute right-3 top-[34px] text-gray-400 hover:text-blue-600 p-2 rounded-lg hover:bg-gray-100 transition-colors"
                             title="Abrir teclado táctil"
                        >
                            <Keyboard size={18} />
                        </button>

                        {formData.clientName && (
                            <div className="absolute top-0 right-0">
                                <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${isKnownClient ? 'bg-blue-50 text-blue-600' : 'bg-green-50 text-green-600'}`}>
                                    {isKnownClient ? 'Recurrente' : 'Nuevo'}
                                </span>
                            </div>
                        )}
                        
                        {showClientSuggestions && filteredClients.length > 0 && (
                            <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-xl z-50 max-h-60 overflow-y-auto custom-scrollbar">
                                <div className="p-2 text-[10px] font-bold text-gray-400 uppercase tracking-wider bg-gray-50 border-b border-gray-100 flex justify-between items-center">
                                     <span>Sugerencias ({filteredClients.length})</span>
                                     <span className="text-[9px]">Selecciona para autocompletar</span>
                                </div>
                                {filteredClients.map((client: any, idx: number) => {
                                    const isVip = client.visits > 5;
                                    const isNew = client.visits === 0;
                                    return (
                                        <button
                                            key={idx}
                                            type="button"
                                            onClick={() => handleSelectClient(client)}
                                            className="w-full text-left px-4 py-3 hover:bg-blue-50 flex items-start justify-between group border-b border-gray-50 last:border-0 transition-colors"
                                        >
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-2 mb-0.5">
                                                    <span className="font-bold text-sm text-gray-800 group-hover:text-blue-700 truncate">{client.name}</span>
                                                    {isVip && <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-yellow-100 text-yellow-700 border border-yellow-200 flex items-center gap-0.5"><Star size={8} fill="currentColor"/> VIP</span>}
                                                    {isNew && <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-green-100 text-green-700 border border-green-200">NUEVO</span>}
                                                    {!isNew && !isVip && <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-gray-100 text-gray-600 border border-gray-200">RECURRENTE</span>}
                                                </div>
                                                
                                                <div className="flex items-center gap-3 text-xs text-gray-500">
                                                     {client.phone && <span className="flex items-center gap-1"><Smartphone size={10}/> {client.phone}</span>}
                                                     {client.email && <span className="hidden sm:flex items-center gap-1"><Mail size={10}/> {client.email}</span>}
                                                </div>
                                                
                                                {client.lastVisit && (
                                                     <div className="mt-1 text-[10px] text-gray-400 flex items-center gap-1">
                                                         <History size={10}/> Última visita: {formatDateES(client.lastVisit)}
                                                     </div>
                                                )}
                                            </div>
                                            <ArrowRight size={16} className="text-gray-300 group-hover:text-blue-500 opacity-0 group-hover:opacity-100 transition-all mt-2"/>
                                        </button>
                                    );
                                })}
                            </div>
                        )}

                        {showKeyboard && (
                            <TouchKeyboard 
                                onInput={handleKeyboardInput} 
                                onDelete={handleKeyboardDelete} 
                                onClose={() => setShowKeyboard(false)} 
                            />
                        )}
                    </div>
                    
                    <div className="relative z-20">
                        <FormInput 
                            label="Teléfono" 
                            type="tel"
                            value={formData.clientPhone} 
                            onChange={e => handleInputChange('clientPhone', e.target.value)} 
                            placeholder="Ej. 555-1234"
                            className="pr-10"
                        />
                        <button
                             type="button"
                             onClick={() => setShowNumpad(!showNumpad)}
                             className="absolute right-3 top-[34px] text-gray-400 hover:text-blue-600 p-2 rounded-lg hover:bg-gray-100 transition-colors"
                             title="Abrir teclado táctil"
                        >
                            <Calculator size={18} />
                        </button>
                        
                        {showNumpad && (
                            <TouchNumpad 
                                onInput={handleNumpadInput} 
                                onDelete={handleNumpadDelete} 
                                onClose={() => setShowNumpad(false)} 
                            />
                        )}
                    </div>
                </>
            ) : (
                <div className="md:col-span-2">
                    <FormInput 
                        label="Motivo del Bloqueo *" 
                        value={formData.clientName} 
                        onChange={e => handleInputChange('clientName', e.target.value)} 
                        error={errors.clientName}
                        placeholder="Ej. Almuerzo, Reunión, Personal..."
                        icon={<Ban size={16} className="text-gray-400"/>}
                    />
                </div>
            )}
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <FormInput 
              label="Fecha *" 
              type="date"
              value={formData.date} 
              onChange={e => handleInputChange('date', e.target.value)}
              error={errors.date}
            />
             <FormSelect 
              label="Especialista *" 
              value={formData.staffId} 
              onChange={e => handleInputChange('staffId', e.target.value)}
              error={errors.staffId}
            >
               {staff.filter((s: Staff) => s.active).map((s: Staff) => (<option key={s.id} value={s.id}>{s.name}</option>))}
            </FormSelect>
        </div>

        <div className="space-y-2">
            <div className="flex items-end gap-4">
                <div className="flex-1">
                    <FormInput 
                        label="Hora *" 
                        type="time"
                        value={formData.time} 
                        onChange={e => handleInputChange('time', e.target.value)}
                        error={errors.time}
                    />
                </div>
                <div className="mb-1">
                    <button
                        type="button"
                        onClick={() => setShowSlots(!showSlots)}
                        className={`h-[50px] flex items-center gap-2 px-6 text-sm font-medium rounded-xl border transition-all active:scale-95 ${showSlots ? 'bg-gray-100 text-gray-700 border-gray-300' : 'bg-white text-blue-600 border-blue-200 hover:bg-blue-50'}`}
                    >
                        <Clock size={18} />
                        {showSlots ? 'Ocultar' : 'Disponibilidad'}
                    </button>
                </div>
            </div>

            {showSlots && (
               <div className="animate-in fade-in slide-in-from-top-2 p-4 bg-gray-50 border border-gray-200 rounded-xl">
                   <label className="block text-xs font-bold text-gray-500 uppercase mb-3 flex items-center gap-2">
                     Horarios Sugeridos ({formData.date})
                   </label>
                   
                   <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-6 gap-3 max-h-48 overflow-y-auto custom-scrollbar">
                       {availableSlots.length > 0 ? availableSlots.map((slot: any) => (
                           <button
                              key={slot.time}
                              type="button"
                              disabled={slot.occupied}
                              onClick={() => { handleInputChange('time', slot.time); setShowSlots(false); }}
                              className={`
                                py-3 text-sm font-medium rounded-lg border transition-all shadow-sm
                                ${slot.occupied 
                                   ? slot.reason === 'closed' 
                                      ? 'bg-gray-200 text-gray-400 border-gray-200 cursor-not-allowed opacity-50' 
                                      : 'bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed line-through opacity-70' 
                                   : formData.time === slot.time
                                     ? `${theme.bg} text-white border-transparent shadow-md scale-105`
                                     : 'bg-white text-gray-700 border-gray-200 hover:border-blue-300 hover:bg-blue-50'
                                }
                              `}
                              title={slot.reason === 'closed' ? 'Fuera de horario laboral' : slot.occupied ? 'Ocupado' : 'Disponible'}
                           >
                              {slot.time}
                           </button>
                       )) : (
                         <div className="col-span-full text-center py-4 text-xs text-gray-500">
                            Selecciona una fecha y especialista para ver horarios
                         </div>
                       )}
                   </div>
                   <div className="mt-2 flex gap-4 justify-center text-[10px] text-gray-500">
                      <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-white border border-gray-300"></div> Disponible</div>
                      <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-gray-100 border border-gray-200 line-through"></div> Ocupado</div>
                      <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-gray-200 border border-gray-200"></div> Cerrado/Descanso</div>
                   </div>
               </div>
            )}
        </div>

        {formType === 'appointment' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <FormSelect 
                  label="Servicio *" 
                  value={formData.serviceId} 
                  onChange={handleServiceChange}
                  error={errors.serviceId}
                >
                   {services.filter((s: Service) => s.active).map((s: Service) => (<option key={s.id} value={s.id}>{s.name} ({s.duration} min)</option>))}
                </FormSelect>
                <div className="grid grid-cols-2 gap-3">
                     <NumberStepper 
                        label="Duración (m)" 
                        value={formData.duration} 
                        step={5}
                        onChange={(val: number) => handleInputChange('duration', val)}
                     />
                     <NumberStepper 
                        label="Precio" 
                        value={formData.price} 
                        step={5}
                        format={(v: number) => formatCurrency(v, config.currency)}
                        onChange={(val: number) => handleInputChange('price', val)}
                     />
                </div>
            </div>
        ) : (
             <div className="grid grid-cols-1 gap-5">
                 <NumberStepper 
                    label="Duración del Bloqueo (min)" 
                    value={formData.duration} 
                    step={15}
                    min={15}
                    onChange={(val: number) => handleInputChange('duration', val)}
                 />
             </div>
        )}

        {formType === 'appointment' && (
            <div className="grid grid-cols-1 gap-2">
                 <label className="block text-sm font-medium text-gray-700">Estado</label>
                 <div className="flex flex-wrap gap-2">
                    {STATUS_OPTIONS.map(opt => (
                        <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleInputChange('status', opt.id)}
                            className={`flex-1 py-3 px-2 rounded-lg border text-sm font-medium transition-all active:scale-95 shadow-sm ${
                                formData.status === opt.id 
                                ? `${opt.bg} ring-2 ring-offset-1 ring-current`
                                : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                            }`}
                        >
                            {opt.label}
                        </button>
                    ))}
                 </div>
            </div>
        )}

        {/* Google Calendar Toggle Section */}
        {config.features.googleCalendar && (
           <div className="mt-4 pt-4 border-t border-gray-100">
              {isGoogleAuthenticated ? (
                  <div className="flex items-center justify-between p-3 bg-green-50 rounded-lg border border-green-100">
                      <div className="flex items-center gap-2">
                          <img src="https://upload.wikimedia.org/wikipedia/commons/a/a5/Google_Calendar_icon_%282020%29.svg" className="w-5 h-5" alt="Google Calendar" />
                          <div>
                              <label htmlFor="syncCheck" className="text-sm font-bold text-gray-800 cursor-pointer select-none">Sincronizar con Google Calendar</label>
                              <p className="text-xs text-green-700">La cita se {editingApt?.googleEventId ? 'actualizará' : 'creará'} en tu calendario.</p>
                          </div>
                      </div>
                      <input 
                        id="syncCheck"
                        type="checkbox" 
                        checked={syncToGoogle} 
                        onChange={(e) => setSyncToGoogle(e.target.checked)}
                        className="w-5 h-5 text-green-600 rounded border-gray-300 focus:ring-green-500"
                      />
                  </div>
              ) : (
                  <button
                     type="button"
                     onClick={onToggleGoogleAuth}
                     className="w-full flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium rounded-xl border border-gray-300 bg-white text-gray-600 hover:bg-gray-50 transition-all"
                  >
                     <img src="https://upload.wikimedia.org/wikipedia/commons/a/a5/Google_Calendar_icon_%282020%29.svg" className="w-5 h-5" alt="Google Calendar" />
                     Conectar Google Calendar para sincronizar
                  </button>
              )}
           </div>
        )}

        <div className="flex justify-end gap-3 pt-6 border-t mt-6">
            <button onClick={() => setAptModalOpen(false)} className="px-6 py-3 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-xl hover:bg-gray-50 transition-transform active:scale-95">Cancelar</button>
            <button onClick={onSubmit} className={`px-6 py-3 text-sm font-medium text-white rounded-xl shadow-lg transition-transform active:scale-95 ${formType === 'block' ? 'bg-gray-800 hover:bg-gray-900' : `${theme.bg} ${theme.hover}`}`}>
                {formType === 'block' ? 'Bloquear Horario' : 'Guardar Cita'}
            </button>
        </div>
    </div>
  );
};

export const ServiceForm = ({ editingService, setServiceModalOpen, handleSaveService, config }: any) => {
  const [formData, setFormData] = useState<Partial<Service>>(editingService || { name: '', duration: 30, price: 0, active: true });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const theme = THEME_CLASSES[config.theme as keyof typeof THEME_CLASSES];

  const validate = () => {
      const newErrors: Record<string, string> = {};
      if (!formData.name?.trim()) newErrors.name = 'El nombre es obligatorio';
      if (!formData.duration || formData.duration <= 0) newErrors.duration = 'La duración debe ser mayor a 0';
      if (formData.price === undefined || formData.price < 0) newErrors.price = 'El precio no puede ser negativo';
      
      setErrors(newErrors);
      return Object.keys(newErrors).length === 0;
  };

  const onSubmit = () => {
      if (validate()) handleSaveService(formData);
  };

  const handleInputChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors(prev => ({ ...prev, [field]: '' }));
  };

  return (
    <div className="space-y-4">
        <FormInput 
            label="Nombre del Servicio *" 
            value={formData.name} 
            onChange={e => handleInputChange('name', e.target.value)} 
            error={errors.name}
            autoFocus
        />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormInput 
                label="Duración (min) *" 
                type="number" 
                min="5"
                value={formData.duration} 
                onChange={e => handleInputChange('duration', parseInt(e.target.value))}
                error={errors.duration}
            />
            <FormInput 
                label={`Precio (${config.currency}) *`}
                type="number" 
                min="0"
                value={formData.price} 
                onChange={e => handleInputChange('price', parseFloat(e.target.value))}
                error={errors.price}
            />
        </div>
        <div className="flex justify-end gap-2 mt-4 pt-4 border-t">
            <button onClick={() => setServiceModalOpen(false)} className="px-4 py-2 text-sm border rounded hover:bg-gray-50 transition-transform active:scale-95">Cancelar</button>
            <button onClick={onSubmit} className={`px-4 py-2 text-sm text-white rounded shadow-sm transition-transform active:scale-95 ${theme.bg} ${theme.hover}`}>Guardar</button>
        </div>
    </div>
  );
};

export const StaffForm = ({ editingStaff, setStaffModalOpen, handleSaveStaff, config }: any) => {
  const [formData, setFormData] = useState<Partial<Staff>>(editingStaff || { 
      name: '', email: '', phone: '', active: true, avatar: '',
      workStart: '09:00', workEnd: '13:00', 
      workStart2: '14:00', workEnd2: '18:00',
      workDays: [1, 2, 3, 4, 5] // Default Mon-Fri
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);
  const theme = THEME_CLASSES[config.theme as keyof typeof THEME_CLASSES];

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.name?.trim()) newErrors.name = 'El nombre es obligatorio';
    if (!formData.email?.trim()) {
        newErrors.email = 'El email es obligatorio';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
        newErrors.email = 'El formato del email no es válido';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const onSubmit = () => {
      if (validate()) handleSaveStaff(formData);
  };

  const handleInputChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors(prev => ({ ...prev, [field]: '' }));
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
          const reader = new FileReader();
          reader.onloadend = () => {
              handleInputChange('avatar', reader.result as string);
          };
          reader.readAsDataURL(file);
      }
  };

  const toggleDay = (dayIndex: number) => {
      const currentDays = formData.workDays || [];
      const newDays = currentDays.includes(dayIndex) 
         ? currentDays.filter(d => d !== dayIndex)
         : [...currentDays, dayIndex];
      handleInputChange('workDays', newDays);
  };

  const DAYS = [
      { id: 1, label: 'L' },
      { id: 2, label: 'M' },
      { id: 3, label: 'X' },
      { id: 4, label: 'J' },
      { id: 5, label: 'V' },
      { id: 6, label: 'S' },
      { id: 0, label: 'D' },
  ];

  return (
    <div className="space-y-4">
        {/* Avatar Upload */}
        <div className="flex flex-col items-center justify-center mb-6">
             <div className="relative group cursor-pointer" onClick={() => fileInputRef.current?.click()}>
                 <img 
                    src={formData.avatar || 'https://ui-avatars.com/api/?name=' + (formData.name || 'User') + '&background=random'} 
                    alt="Avatar" 
                    className="w-24 h-24 rounded-full object-cover border-4 border-gray-100 shadow-sm" 
                 />
                 <div className="absolute inset-0 bg-black/40 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                     <Camera className="text-white w-8 h-8" />
                 </div>
                 <div className="absolute bottom-0 right-0 bg-blue-600 text-white p-1.5 rounded-full border-2 border-white shadow-sm">
                     <Upload size={12} />
                 </div>
             </div>
             <p className="text-xs text-gray-500 mt-2">Click para subir foto</p>
             <input 
                type="file" 
                ref={fileInputRef} 
                className="hidden" 
                accept="image/*" 
                onChange={handleImageUpload} 
             />
        </div>

        <FormInput 
            label="Nombre Completo *" 
            value={formData.name} 
            onChange={e => handleInputChange('name', e.target.value)} 
            error={errors.name}
            autoFocus
        />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormInput 
                label="Email *" 
                type="email"
                value={formData.email} 
                onChange={e => handleInputChange('email', e.target.value)}
                error={errors.email}
            />
            <FormInput 
                label="Teléfono" 
                type="tel"
                value={formData.phone} 
                onChange={e => handleInputChange('phone', e.target.value)}
            />
        </div>

        {/* Working Hours Configuration */}
        <div className="mt-4 pt-4 border-t border-gray-100">
            <label className="block text-sm font-bold text-gray-700 mb-3 flex items-center gap-2">
                <Clock size={16}/> Configuración de Horario (Turnos)
            </label>
            
            <div className="space-y-4 mb-4">
                <div className="bg-gray-50 p-3 rounded-lg border border-gray-200">
                    <span className="text-xs font-bold text-gray-500 uppercase mb-2 block">Turno Mañana (Periodo 1)</span>
                    <div className="grid grid-cols-2 gap-4">
                         <FormInput 
                            label="Inicio" 
                            type="time"
                            value={formData.workStart} 
                            onChange={e => handleInputChange('workStart', e.target.value)}
                         />
                         <FormInput 
                            label="Fin" 
                            type="time"
                            value={formData.workEnd} 
                            onChange={e => handleInputChange('workEnd', e.target.value)}
                         />
                    </div>
                </div>

                <div className="bg-gray-50 p-3 rounded-lg border border-gray-200">
                    <div className="flex justify-between items-center mb-2">
                        <span className="text-xs font-bold text-gray-500 uppercase block">Turno Tarde (Periodo 2) - Opcional</span>
                        <button 
                            type="button" 
                            onClick={() => { handleInputChange('workStart2', ''); handleInputChange('workEnd2', ''); }}
                            className="text-[10px] text-red-500 hover:underline"
                        >
                            Limpiar
                        </button>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                         <FormInput 
                            label="Inicio" 
                            type="time"
                            value={formData.workStart2 || ''} 
                            onChange={e => handleInputChange('workStart2', e.target.value)}
                         />
                         <FormInput 
                            label="Fin" 
                            type="time"
                            value={formData.workEnd2 || ''} 
                            onChange={e => handleInputChange('workEnd2', e.target.value)}
                         />
                    </div>
                </div>
            </div>
            
            <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Días Laborales</label>
                <div className="flex justify-between gap-1">
                    {DAYS.map(day => {
                        const isSelected = formData.workDays?.includes(day.id);
                        return (
                            <button
                                key={day.id}
                                type="button"
                                onClick={() => toggleDay(day.id)}
                                className={`w-9 h-9 rounded-full text-xs font-bold transition-all active:scale-90 ${isSelected ? `${theme.bg} text-white shadow-md` : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}
                            >
                                {day.label}
                            </button>
                        );
                    })}
                </div>
            </div>
        </div>

        <div className="flex justify-end gap-2 mt-4 pt-4 border-t">
            <button onClick={() => setStaffModalOpen(false)} className="px-4 py-2 text-sm border rounded hover:bg-gray-50 transition-transform active:scale-95">Cancelar</button>
            <button onClick={onSubmit} className={`px-4 py-2 text-sm text-white rounded shadow-sm transition-transform active:scale-95 ${theme.bg} ${theme.hover}`}>Guardar</button>
        </div>
    </div>
  );
};

export const ReminderChannelCard = ({ label, icon: Icon, colorClass, channelKey, config, handleUpdateConfig }: 
  { label: string, icon: React.FC<any>, colorClass: string, channelKey: 'email' | 'sms' | 'whatsapp', config: CompanyConfig, handleUpdateConfig: (cfg: CompanyConfig) => void }) => {
  const channelConfig = config.reminderChannels?.[channelKey] || { enabled: false, webhookUrl: '', apiKey: '' };
  const toggleChannel = (checked: boolean) => { 
    const newConfig = {
      ...config,
      reminderChannels: {
        ...config.reminderChannels,
        [channelKey]: { 
          ...channelConfig, 
          enabled: checked 
        }
      } as any
    };
    handleUpdateConfig(newConfig); 
  };
  const updateField = (field: string, value: string) => { 
    const newConfig = {
      ...config,
      reminderChannels: {
        ...config.reminderChannels,
        [channelKey]: { 
          ...channelConfig, 
          [field]: value 
        }
      } as any
    };
    handleUpdateConfig(newConfig); 
  };
  return (
    <div className={`p-4 border rounded-lg transition-all ${channelConfig.enabled ? `bg-${colorClass}-50 border-${colorClass}-200` : 'hover:bg-gray-50 bg-white border-gray-200'}`}>
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-3">
          <div className={`p-2 rounded-full ${channelConfig.enabled ? `bg-${colorClass}-100 text-${colorClass}-600` : 'bg-gray-100 text-gray-500'}`}><Icon size={20}/></div><span className="font-medium text-gray-700 capitalize">{label}</span>
        </div>
        <div className="relative w-11 h-6" onClick={(e) => { e.preventDefault(); toggleChannel(!channelConfig.enabled); }}>
            <div className={`w-11 h-6 rounded-full transition-colors cursor-pointer ${channelConfig.enabled ? `bg-${colorClass}-600` : 'bg-gray-200'}`}></div>
            <div className={`absolute top-1 left-1 bg-white w-4 h-4 rounded-full transition-transform pointer-events-none ${channelConfig.enabled ? 'translate-x-5' : ''}`}></div>
        </div>
      </div>
      {channelConfig.enabled && (
        <div className="mt-3 pt-3 border-t border-black/5 space-y-3 animate-in fade-in slide-in-from-top-2">
          <div>
              <label className="block text-[10px] uppercase font-bold text-gray-500 mb-1">Webhook URL (N8n / API)</label>
              <input 
                 type="url" 
                 placeholder="https://hook.n8n.io/..." 
                 className={`w-full text-xs border rounded-md shadow-sm focus:border-blue-500 focus:ring-blue-500 p-1.5 ${!channelConfig.webhookUrl ? 'border-red-300' : 'border-gray-300'}`}
                 value={channelConfig.webhookUrl || ''} 
                 onChange={(e) => updateField('webhookUrl', e.target.value)} 
                 required
              />
          </div>
          <div><label className="block text-[10px] uppercase font-bold text-gray-500 mb-1">API Key / Token (Opcional)</label><input type="password" placeholder="sk_..." className="w-full text-xs border-gray-300 rounded-md shadow-sm focus:border-blue-500 focus:ring-blue-500 p-1.5" value={channelConfig.apiKey || ''} onChange={(e) => updateField('apiKey', e.target.value)} /></div>
        </div>
      )}
    </div>
  );
};