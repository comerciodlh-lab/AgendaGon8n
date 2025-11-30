
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Settings, Users, Briefcase, Database, Shield, Save, Upload, Image as ImageIcon, DollarSign, 
  Mail, MessageSquare, MessageCircle, RefreshCw, Copy, CheckCircle, Plus, Edit2, Trash2, RotateCcw,
  AlertCircle, Code, Share2, Palette, Moon, Sun, Zap, Check, XCircle, Clock, Layout, FileJson, Bot, Lock,
  Star, Ban, Cpu, Calendar, CheckSquare, Info, Loader2
} from 'lucide-react';
import { CompanyConfig, Staff, Service, Appointment, AppointmentStyleRule } from '../types';
import { THEME_CLASSES } from '../constants';
import { formatCurrency } from '../utils';
import { db } from '../services/db';
import { initGoogleClient, validateGoogleCredentials } from '../services/googleService';
import { ReminderChannelCard } from '../components/SharedComponents';
import { N8N_TEMPLATES } from '../services/n8nService';

export const AdminPanel = ({ 
  config, handleUpdateConfig, handleResetData, isGoogleAuthenticated, setGoogleAuthenticated, showToast, staff, setStaff, services, setServices, setEditingStaff, setStaffModalOpen, setEditingService, setServiceModalOpen, appointments 
}: any) => {
  const [adminTab, setAdminTab] = useState<'general' | 'staff' | 'services' | 'security' | 'advanced'>('general');
  const [saveIndicator, setSaveIndicator] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [passForm, setPassForm] = useState({ current: '', new: '', confirm: '' });
  const [localConfig, setLocalConfig] = useState<CompanyConfig>(config);
  
  // Use localConfig for theme to enable "Live Preview" inside Admin Panel
  const theme = THEME_CLASSES[localConfig.theme as keyof typeof THEME_CLASSES];

  // Google Validation State
  const [credStatus, setCredStatus] = useState<'idle' | 'testing' | 'valid' | 'invalid'>('idle');
  const [credError, setCredError] = useState('');

  // State for styling rule editor
  const [editingRule, setEditingRule] = useState<Partial<AppointmentStyleRule> | null>(null);

  // State for N8n Generator
  const [selectedBlueprint, setSelectedBlueprint] = useState<string>('FULL_SCHEDULING_AGENT');

  // Styling Presets
  const STYLE_PRESETS = [
    { 
        name: 'Canceladas (Rojo)', 
        field: 'status', 
        operator: 'equals', 
        value: 'cancelled', 
        style: { backgroundColor: '#FEE2E2', textColor: '#991B1B' }, 
        icon: Ban,
        description: 'Tacha y colorea en rojo'
    },
    { 
        name: 'Confirmadas (Verde)', 
        field: 'status', 
        operator: 'equals', 
        value: 'confirmed', 
        style: { backgroundColor: '#DCFCE7', textColor: '#166534' }, 
        icon: CheckCircle,
        description: 'Resalta citas seguras'
    },
    { 
        name: 'Alto Valor (>$100)', 
        field: 'price', 
        operator: 'greater', 
        value: '100', 
        style: { backgroundColor: '#FEF3C7', textColor: '#92400E' }, 
        icon: DollarSign,
        description: 'Destaca ingresos altos'
    },
    { 
        name: 'Cliente VIP', 
        field: 'clientName', 
        operator: 'contains', 
        value: 'VIP', 
        style: { backgroundColor: '#F3E8FF', textColor: '#6B21A8' }, 
        icon: Star,
        description: 'Etiqueta clientes especiales'
    },
  ];

  useEffect(() => { setLocalConfig(config); }, [config]);
  useEffect(() => { setSaveIndicator(true); const timer = setTimeout(() => setSaveIndicator(false), 1000); return () => clearTimeout(timer); }, [config]);

  const hasUnsavedChanges = useMemo(() => { 
      return JSON.stringify(localConfig) !== JSON.stringify(config); 
  }, [localConfig, config]);
  
  const saveChanges = async () => { 
      try {
        let configToSave = { ...localConfig };
        
        // 1. Styling Rules Logic
        if (editingRule && editingRule.id) {
            const currentRules = configToSave.stylingRules || [];
            const ruleExists = currentRules.some(r => r.id === editingRule.id);
            
            if (ruleExists) {
                const updatedRules = currentRules.map(r => r.id === editingRule.id ? editingRule as AppointmentStyleRule : r);
                configToSave.stylingRules = updatedRules;
            } else {
                configToSave.stylingRules = [...currentRules, editingRule as AppointmentStyleRule];
            }
            setEditingRule(null);
            setLocalConfig(configToSave);
        }

        // 2. Google Calendar Check (Robust Save)
        // If enabled but keys are missing, we automatically disable it to prevent runtime errors, but allow saving.
        if (configToSave.features.googleCalendar) {
            if (!configToSave.googleClientId?.trim() || !configToSave.googleApiKey?.trim()) {
                configToSave.features.googleCalendar = false;
                updateLocal({ features: { ...configToSave.features, googleCalendar: false } });
                showToast("Google Calendar desactivado: Faltan credenciales");
            }
        }

        // 3. Reminder Channels Logic - Basic format check
        if (configToSave.reminderChannels) {
            const channels = ['email', 'sms', 'whatsapp'] as const;
            for (const ch of channels) {
                const setting = configToSave.reminderChannels[ch];
                if (setting?.enabled && setting.webhookUrl) {
                    configToSave.reminderChannels[ch] = { 
                        ...setting, 
                        webhookUrl: setting.webhookUrl.trim() 
                    };
                }
            }
        }

        await handleUpdateConfig(configToSave); 
        showToast("Configuración guardada correctamente"); 
      } catch (error) {
        console.error("Error saving config:", error);
        showToast("Error al guardar cambios");
      }
  };
  
  const updateLocal = (updates: Partial<CompanyConfig>) => { setLocalConfig(prev => ({ ...prev, ...updates })); };

  const toggleFeature = (featureKey: keyof CompanyConfig['features']) => {
      const features = { ...localConfig.features, [featureKey]: !localConfig.features[featureKey] };
      updateLocal({ features });
  };

  const toggleDarkMode = () => {
      const newVal = !localConfig.darkMode;
      updateLocal({ darkMode: newVal });
      const newConfig = { ...localConfig, darkMode: newVal };
      handleUpdateConfig(newConfig);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => { const file = e.target.files?.[0]; if (file) { const reader = new FileReader(); reader.onloadend = () => { updateLocal({ logoUrl: reader.result as string }); }; reader.readAsDataURL(file); } };
  
  const handleChangePassword = () => { 
      const currentStoredPass = config.adminPassword || 'admin'; 
      if (passForm.current !== currentStoredPass) { alert("La contraseña actual es incorrecta."); return; } 
      if (passForm.new.length < 4) { alert("La nueva contraseña es muy corta (mínimo 4 caracteres)."); return; } 
      if (passForm.new !== passForm.confirm) { alert("La confirmación de la contraseña no coincide."); return; } 
      const newConfig = { ...config, adminPassword: passForm.new }; 
      handleUpdateConfig(newConfig); 
      showToast("Contraseña de seguridad actualizada"); 
      setPassForm({ current: '', new: '', confirm: '' }); 
  };

  const handleTestCredentials = async () => {
      setCredStatus('testing');
      setCredError('');
      
      if (!localConfig.googleApiKey || !localConfig.googleClientId) {
          setCredStatus('invalid');
          setCredError('Faltan claves por ingresar');
          return;
      }

      const result = await validateGoogleCredentials(localConfig.googleApiKey, localConfig.googleClientId);
      
      if (result.success) {
          setCredStatus('valid');
      } else {
          setCredStatus('invalid');
          setCredError(result.error || 'Error desconocido');
      }
  };
  
  const apiCredentials = db.getCredentials();
  const isRealDb = db.isRealDb();

  useEffect(() => {
     if (localConfig.googleClientId && localConfig.googleApiKey) {
        initGoogleClient(localConfig.googleApiKey, localConfig.googleClientId)
          .catch(e => console.error("Failed to init Google API in Admin", e));
     }
  }, [localConfig.googleClientId, localConfig.googleApiKey]);
  
  const handleAddRule = () => {
    const newRule: AppointmentStyleRule = {
        id: Math.random().toString(36).substr(2, 9),
        name: 'Nueva Regla',
        field: 'status',
        operator: 'equals',
        value: 'confirmed',
        style: { backgroundColor: '#DBEAFE', textColor: '#1E40AF' }
    };
    const currentRules = localConfig.stylingRules || [];
    const newRules = [...currentRules, newRule];
    updateLocal({ stylingRules: newRules });
    setEditingRule(newRule);
  };
  
  const handleAddPreset = (preset: any) => {
      const newRule: AppointmentStyleRule = {
          id: Math.random().toString(36).substr(2, 9),
          name: preset.name,
          field: preset.field,
          operator: preset.operator,
          value: preset.value,
          style: { ...preset.style }
      };
      const currentRules = localConfig.stylingRules || [];
      updateLocal({ stylingRules: [...currentRules, newRule] });
      setEditingRule(newRule);
      showToast(`Regla "${preset.name}" agregada`);
  };

  const handleSaveRule = () => {
      if (!editingRule || !editingRule.id) return;
      const currentRules = localConfig.stylingRules || [];
      const updatedRules = currentRules.map(r => r.id === editingRule.id ? editingRule as AppointmentStyleRule : r);
      updateLocal({ stylingRules: updatedRules });
      setEditingRule(null);
  };

  const handleDeleteRule = (id: string) => {
      const updatedRules = (localConfig.stylingRules || []).filter(r => r.id !== id);
      updateLocal({ stylingRules: updatedRules });
      if (editingRule?.id === id) setEditingRule(null);
  };

  const toggleStaffActive = async (s: Staff) => {
      const updated = { ...s, active: !s.active };
      const newStaffList = staff.map((st: Staff) => st.id === s.id ? updated : st);
      setStaff(newStaffList);
      await db.staff.save(updated);
  };

  const toggleServiceActive = async (s: Service) => {
      const updated = { ...s, active: !s.active };
      const newServices = services.map((svc: Service) => svc.id === s.id ? updated : svc);
      setServices(newServices);
      await db.services.save(updated);
  };
  
  const NavButton = ({ icon: Icon, label, active, onClick }: any) => (
    <button 
        onClick={onClick}
        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
        active 
            ? `${theme.light} ${theme.text} shadow-sm` 
            : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
        }`}
    >
        <Icon size={18} className={active ? theme.text : 'text-gray-400'} />
        {label}
    </button>
  );

  return (
     <div className="bg-white h-full flex flex-col md:flex-row w-full text-gray-800">
        {/* Sidebar */}
        <div className="w-full md:w-64 bg-gray-50 border-r border-gray-200 flex-shrink-0 flex flex-col">
            <div className="p-5 border-b border-gray-100 hidden md:block">
                <h3 className="font-bold text-gray-800 text-lg">Configuración</h3>
                <p className="text-xs text-gray-500">Administración del sistema</p>
            </div>
            
             <div className="md:hidden p-4 border-b bg-white sticky top-0 z-20">
                 <select 
                    value={adminTab} 
                    onChange={(e) => setAdminTab(e.target.value as any)}
                    className="w-full p-2 border rounded-md text-sm text-gray-700 bg-gray-50"
                 >
                    <option value="general">General</option>
                    <option value="staff">Personal</option>
                    <option value="services">Servicios</option>
                    <option value="advanced">Avanzado</option>
                    <option value="security">Seguridad</option>
                 </select>
             </div>

            <nav className="flex-1 overflow-y-auto p-3 space-y-1 hidden md:block">
               <NavButton icon={Settings} label="General" active={adminTab === 'general'} onClick={() => setAdminTab('general')} />
               <NavButton icon={Users} label="Equipo" active={adminTab === 'staff'} onClick={() => setAdminTab('staff')} />
               <NavButton icon={Briefcase} label="Servicios" active={adminTab === 'services'} onClick={() => setAdminTab('services')} />
               <NavButton icon={Cpu} label="Avanzado" active={adminTab === 'advanced'} onClick={() => setAdminTab('advanced')} />
               <NavButton icon={Shield} label="Seguridad" active={adminTab === 'security'} onClick={() => setAdminTab('security')} />
            </nav>
            
            <div className="p-4 border-t border-gray-200 text-xs text-gray-400 hidden md:block">
                Versión 2.5.3
            </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto h-full bg-white relative">
           <div className="p-6 md:p-8 max-w-5xl mx-auto">
           
           {/* === GENERAL TAB === */}
           {adminTab === 'general' && (
             <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
               <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100">
                 <div className="flex justify-between items-center mb-4"><h3 className="text-lg font-semibold flex items-center gap-2 text-gray-800"><Briefcase className="w-5 h-5"/> Identidad de Marca</h3><button onClick={saveChanges} disabled={!hasUnsavedChanges && !editingRule} className={`text-xs flex items-center gap-1 px-3 py-1.5 rounded-full transition-all duration-300 font-medium ${hasUnsavedChanges || editingRule ? 'bg-blue-600 text-white shadow-md hover:bg-blue-700 active:scale-95' : 'bg-gray-100 text-gray-400 cursor-default'}`}><Save size={12} /> {(hasUnsavedChanges || editingRule) ? 'Guardar Cambios' : 'Sin cambios'}</button></div>
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                   <div className="space-y-4"><div><label className="block text-sm font-medium text-gray-700 mb-1">Nombre de Empresa</label><input type="text" value={localConfig.companyName} onChange={e => updateLocal({ companyName: e.target.value })} className="block w-full rounded-md border-gray-300 shadow-sm border p-2 focus:ring-blue-500 focus:border-blue-500" /></div></div>
                   <div className="space-y-4"><div><label className="block text-sm font-medium text-gray-700 mb-1">Logo</label><div className="flex flex-col gap-3"><div className="flex gap-4 items-start"><div className="w-20 h-20 rounded-lg border-2 border-dashed border-gray-300 bg-gray-50 flex-shrink-0 flex items-center justify-center overflow-hidden relative">{localConfig.logoUrl ? <img src={localConfig.logoUrl} alt="Preview" className="w-full h-full object-contain"/> : <ImageIcon className="text-gray-400 w-8 h-8"/>}</div><div className="flex-1"><div onClick={() => fileInputRef.current?.click()} className="border border-gray-300 rounded-md p-3 text-center cursor-pointer hover:bg-gray-50 transition-colors mb-2"><Upload className="w-5 h-5 mx-auto text-gray-400 mb-1"/><span className="text-xs text-gray-600 font-medium">Click para subir imagen</span><input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleLogoUpload}/></div><div className="relative"><span className="absolute top-2 left-3 text-xs text-gray-400 uppercase font-bold">O URL:</span><input type="text" value={localConfig.logoUrl || ''} onChange={e => updateLocal({ logoUrl: e.target.value })} className="block w-full rounded-md border-gray-300 shadow-sm border p-2 pt-6 text-sm focus:ring-blue-500 focus:border-blue-500" placeholder="https://ejemplo.com/logo.png" /></div></div></div></div></div></div>
                   
                   <div className="border-t pt-6 mt-6">
                       <h3 className="text-lg font-semibold text-gray-800 mb-4">Tamaño de Logotipo y Nombre</h3>
                       <div className="grid grid-cols-3 gap-2 mb-8">
                           <button onClick={() => updateLocal({ brandingSize: 'small' })} className={`px-3 py-2 text-sm rounded-lg border transition-all ${localConfig.brandingSize === 'small' || !localConfig.brandingSize ? 'bg-blue-50 border-blue-500 text-blue-700 font-medium' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'}`}>Normal</button>
                           <button onClick={() => updateLocal({ brandingSize: 'medium' })} className={`px-3 py-2 text-sm rounded-lg border transition-all ${localConfig.brandingSize === 'medium' ? 'bg-blue-50 border-blue-500 text-blue-700 font-medium' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'}`}>Grande (+25%)</button>
                           <button onClick={() => updateLocal({ brandingSize: 'large' })} className={`px-3 py-2 text-sm rounded-lg border transition-all ${localConfig.brandingSize === 'large' ? 'bg-blue-50 border-blue-500 text-blue-700 font-medium' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'}`}>Extra (+50%)</button>
                       </div>

                       <h3 className="text-lg font-semibold text-gray-800 mb-4 mt-8">Apariencia</h3>
                       <div className="flex items-center justify-between gap-4 p-4 border rounded-lg bg-gray-50 transition-colors mb-6">
                           <div className="flex items-center gap-2">
                               {localConfig.darkMode ? <Moon className="text-blue-600 w-5 h-5" /> : <Sun className="text-orange-500 w-5 h-5" />}
                               <span className="font-medium text-gray-700">Modo Oscuro</span>
                           </div>
                           <button onClick={toggleDarkMode} className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${localConfig.darkMode ? 'bg-blue-600' : 'bg-gray-200'}`}>
                                <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${localConfig.darkMode ? 'translate-x-6' : 'translate-x-1'}`} />
                           </button>
                       </div>
                       
                       <label className="block text-sm font-medium text-gray-700 mb-2">Color del Tema</label>
                       <div className="flex gap-2 flex-wrap">
                           {(Object.keys(THEME_CLASSES) as Array<keyof typeof THEME_CLASSES>).map(color => {
                               const colorClass = THEME_CLASSES[color];
                               const isActive = localConfig.theme === color;
                               return (
                                   <button 
                                       key={color} 
                                       onClick={() => updateLocal({ theme: color })} 
                                       className={`w-10 h-10 rounded-full transition-all duration-200 ${colorClass.bg} ${isActive ? `ring-2 ring-offset-2 ${colorClass.ring} scale-110` : 'hover:scale-105'}`} 
                                       title={color} 
                                   />
                               );
                           })}
                       </div>
                   </div>
                 </div>
               </div>

               {/* MOVED STYLING CONTENT HERE */}
               <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
                   <div className="flex justify-between items-center mb-6">
                       <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2"><Palette className="w-5 h-5"/> Reglas de Estilo</h3>
                       <button onClick={handleAddRule} className="text-sm bg-blue-50 text-blue-600 px-3 py-1.5 rounded-lg font-medium hover:bg-blue-100 flex items-center gap-1"><Plus size={16}/> Nueva Regla</button>
                   </div>
                   
                   <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
                       <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                           <h4 className="text-xs font-bold text-gray-500 uppercase mb-3">Presets Rápidos</h4>
                           <div className="space-y-2">
                               {STYLE_PRESETS.map((preset, idx) => (
                                   <button key={idx} onClick={() => handleAddPreset(preset)} className="w-full flex items-center gap-3 p-2 bg-white border border-gray-200 rounded-lg hover:border-blue-400 transition-all text-left group">
                                       <div className="p-1.5 rounded bg-gray-100 text-gray-500 group-hover:text-blue-600 group-hover:bg-blue-50"><preset.icon size={16}/></div>
                                       <div>
                                           <div className="font-bold text-sm text-gray-700">{preset.name}</div>
                                           <div className="text-xs text-gray-400">{preset.description}</div>
                                       </div>
                                       <Plus size={16} className="ml-auto text-gray-300 group-hover:text-blue-500 opacity-0 group-hover:opacity-100 transition-opacity"/>
                                   </button>
                               ))}
                           </div>
                       </div>
                       <div>
                           <h4 className="text-xs font-bold text-gray-500 uppercase mb-3">Reglas Activas</h4>
                           <div className="space-y-2">
                               {(localConfig.stylingRules || []).length === 0 ? (
                                   <div className="text-center py-8 text-gray-400 text-sm border-2 border-dashed border-gray-200 rounded-lg">No hay reglas definidas</div>
                               ) : (
                                   (localConfig.stylingRules || []).map((rule, idx) => (
                                       <div key={rule.id || idx} className="flex items-center gap-3 p-3 bg-white border border-gray-200 rounded-lg shadow-sm">
                                           <div className="w-4 h-4 rounded-full border" style={{ backgroundColor: rule.style.backgroundColor, borderColor: rule.style.textColor }}></div>
                                           <div className="flex-1">
                                               <div className="font-bold text-sm text-gray-800">{rule.name}</div>
                                               <div className="text-xs text-gray-500">Si {rule.field} {rule.operator} "{rule.value}"</div>
                                           </div>
                                           <button onClick={() => setEditingRule(rule)} className="p-1.5 text-gray-400 hover:text-blue-600 rounded"><Edit2 size={16}/></button>
                                           <button onClick={() => handleDeleteRule(rule.id)} className="p-1.5 text-gray-400 hover:text-red-600 rounded"><Trash2 size={16}/></button>
                                       </div>
                                   ))
                               )}
                           </div>
                       </div>
                   </div>

                   {/* Rule Editor */}
                   {editingRule && (
                       <div className="border-t pt-6 animate-in slide-in-from-bottom-2">
                           <h4 className="font-bold text-gray-800 mb-4 flex items-center gap-2"><Edit2 size={16}/> Editando Regla</h4>
                           <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                               <div>
                                   <label className="block text-xs font-bold text-gray-500 mb-1">Nombre</label>
                                   <input type="text" value={editingRule.name} onChange={e => setEditingRule({...editingRule, name: e.target.value})} className="w-full text-sm border-gray-300 rounded-lg shadow-sm" />
                               </div>
                               <div>
                                   <label className="block text-xs font-bold text-gray-500 mb-1">Campo</label>
                                   <select value={editingRule.field} onChange={e => setEditingRule({...editingRule, field: e.target.value as any})} className="w-full text-sm border-gray-300 rounded-lg shadow-sm">
                                       <option value="status">Estado</option>
                                       <option value="serviceId">Servicio</option>
                                       <option value="staffId">Personal</option>
                                       <option value="clientName">Cliente</option>
                                       <option value="price">Precio</option>
                                   </select>
                               </div>
                               <div>
                                   <label className="block text-xs font-bold text-gray-500 mb-1">Operador</label>
                                   <select value={editingRule.operator} onChange={e => setEditingRule({...editingRule, operator: e.target.value as any})} className="w-full text-sm border-gray-300 rounded-lg shadow-sm">
                                       <option value="equals">Igual a</option>
                                       <option value="contains">Contiene</option>
                                       <option value="greater">Mayor que</option>
                                       <option value="less">Menor que</option>
                                   </select>
                               </div>
                               <div>
                                   <label className="block text-xs font-bold text-gray-500 mb-1">Valor</label>
                                   <input type="text" value={editingRule.value} onChange={e => setEditingRule({...editingRule, value: e.target.value})} className="w-full text-sm border-gray-300 rounded-lg shadow-sm" placeholder="Ej. confirmed" />
                               </div>
                               <div>
                                   <label className="block text-xs font-bold text-gray-500 mb-1">Color Fondo</label>
                                   <div className="flex gap-2">
                                       <input type="color" value={editingRule.style?.backgroundColor} onChange={e => setEditingRule({...editingRule, style: { ...editingRule.style!, backgroundColor: e.target.value }})} className="h-9 w-9 p-0 border-none rounded cursor-pointer" />
                                       <input type="text" value={editingRule.style?.backgroundColor} onChange={e => setEditingRule({...editingRule, style: { ...editingRule.style!, backgroundColor: e.target.value }})} className="flex-1 text-sm border-gray-300 rounded-lg shadow-sm uppercase" />
                                   </div>
                               </div>
                               <div>
                                   <label className="block text-xs font-bold text-gray-500 mb-1">Color Texto</label>
                                   <div className="flex gap-2">
                                       <input type="color" value={editingRule.style?.textColor} onChange={e => setEditingRule({...editingRule, style: { ...editingRule.style!, textColor: e.target.value }})} className="h-9 w-9 p-0 border-none rounded cursor-pointer" />
                                       <input type="text" value={editingRule.style?.textColor} onChange={e => setEditingRule({...editingRule, style: { ...editingRule.style!, textColor: e.target.value }})} className="flex-1 text-sm border-gray-300 rounded-lg shadow-sm uppercase" />
                                   </div>
                               </div>
                           </div>
                           <div className="mt-4 flex justify-end gap-2">
                               <button onClick={() => setEditingRule(null)} className="px-3 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg">Cancelar</button>
                               <button onClick={handleSaveRule} className="px-3 py-2 text-sm bg-blue-600 text-white rounded-lg shadow-sm hover:bg-blue-700">Aplicar (Local)</button>
                           </div>
                       </div>
                   )}
                </div>
             </div>
           )}

           {/* === STAFF TAB === */}
           {adminTab === 'staff' && (
             <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
               <div className="flex justify-between items-center bg-white p-4 rounded-lg shadow-sm border border-gray-100">
                  <div>
                    <h3 className="text-lg font-bold text-gray-800">Gestión de Equipo</h3>
                    <p className="text-sm text-gray-500">Administra usuarios y permisos</p>
                  </div>
                  <button onClick={() => { setEditingStaff(null); setStaffModalOpen(true); }} className={`px-4 py-2 text-sm font-medium text-white rounded-lg shadow-md transition-all active:scale-95 flex items-center gap-2 ${theme.bg} ${theme.hover}`}>
                    <Plus size={18} /> Nuevo Miembro
                  </button>
               </div>

               <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {staff.map((s: Staff) => (
                    <div key={s.id} className="bg-white p-4 rounded-xl border border-gray-200 hover:shadow-md transition-shadow relative group">
                        <div className="flex items-start gap-3">
                           <div className="relative">
                               <img src={s.avatar} alt={s.name} className="w-12 h-12 rounded-full object-cover border border-gray-100"/>
                               <div className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-white ${s.active ? 'bg-green-500' : 'bg-gray-400'}`}></div>
                           </div>
                           <div className="flex-1 min-w-0">
                               <h4 className="font-bold text-gray-800 truncate">{s.name}</h4>
                               <p className="text-xs text-gray-500 truncate">{s.email}</p>
                               <span className={`inline-block mt-1 px-2 py-0.5 rounded text-[10px] uppercase font-bold tracking-wider ${s.role === 'admin' ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'}`}>
                                   {s.role}
                               </span>
                           </div>
                           <div className="flex flex-col gap-1">
                               <button onClick={() => { setEditingStaff(s); setStaffModalOpen(true); }} className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded"><Edit2 size={16}/></button>
                               <button onClick={() => toggleStaffActive(s)} className={`p-1.5 rounded ${s.active ? 'text-green-600 bg-green-50 hover:bg-green-100' : 'text-gray-400 hover:bg-gray-100'}`} title={s.active ? "Desactivar" : "Activar"}><CheckCircle size={16}/></button>
                           </div>
                        </div>
                    </div>
                  ))}
               </div>
             </div>
           )}

           {/* === SERVICES TAB === */}
           {adminTab === 'services' && (
             <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
               <div className="flex justify-between items-center bg-white p-4 rounded-lg shadow-sm border border-gray-100">
                  <div>
                    <h3 className="text-lg font-bold text-gray-800">Catálogo de Servicios</h3>
                    <p className="text-sm text-gray-500">Configura precios y duraciones</p>
                  </div>
                  <button onClick={() => { setEditingService(null); setServiceModalOpen(true); }} className={`px-4 py-2 text-sm font-medium text-white rounded-lg shadow-md transition-all active:scale-95 flex items-center gap-2 ${theme.bg} ${theme.hover}`}>
                    <Plus size={18} /> Nuevo Servicio
                  </button>
               </div>

               <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                   <table className="w-full text-left text-sm text-gray-600">
                       <thead className="bg-gray-50 text-xs uppercase font-bold text-gray-500 border-b border-gray-200">
                           <tr>
                               <th className="px-6 py-3">Nombre</th>
                               <th className="px-6 py-3">Duración</th>
                               <th className="px-6 py-3">Precio</th>
                               <th className="px-6 py-3 text-right">Acciones</th>
                           </tr>
                       </thead>
                       <tbody className="divide-y divide-gray-100">
                           {services.map((svc: Service) => (
                               <tr key={svc.id} className="hover:bg-gray-50 transition-colors group">
                                   <td className="px-6 py-3 font-medium text-gray-800 flex items-center gap-2">
                                       <div className={`w-2 h-2 rounded-full ${svc.active ? 'bg-green-500' : 'bg-gray-300'}`}></div>
                                       {svc.name}
                                   </td>
                                   <td className="px-6 py-3">{svc.duration} min</td>
                                   <td className="px-6 py-3 font-medium">{formatCurrency(svc.price, config.currency)}</td>
                                   <td className="px-6 py-3 text-right">
                                     <div className="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <button onClick={() => { setEditingService(svc); setServiceModalOpen(true); }} className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"><Edit2 size={16}/></button>
                                        <button onClick={() => toggleServiceActive(svc)} className={`p-1.5 rounded transition-colors ${svc.active ? 'text-green-600 bg-green-50 hover:bg-green-100' : 'text-gray-400 hover:bg-gray-100'}`} title={svc.active ? "Desactivar" : "Activar"}><CheckCircle size={16}/></button>
                                     </div>
                                   </td>
                               </tr>
                           ))}
                       </tbody>
                   </table>
               </div>
             </div>
           )}

           {/* === ADVANCED TAB === */}
           {adminTab === 'advanced' && (
             <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
                    <h3 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
                        <Calendar className="w-5 h-5"/> Google Calendar API
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Google Client ID</label>
                                <input type="text" value={localConfig.googleClientId || ''} onChange={e => updateLocal({ googleClientId: e.target.value })} className="block w-full rounded-md border-gray-300 shadow-sm border p-2 focus:ring-blue-500 text-sm" placeholder="...apps.googleusercontent.com" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Google API Key</label>
                                <input type="password" value={localConfig.googleApiKey || ''} onChange={e => updateLocal({ googleApiKey: e.target.value })} className="block w-full rounded-md border-gray-300 shadow-sm border p-2 focus:ring-blue-500 text-sm" placeholder="AIza..." />
                            </div>
                            <div className="flex items-center gap-2 pt-2">
                                <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                                    <input type="checkbox" checked={!!localConfig.features.googleCalendar} onChange={() => toggleFeature('googleCalendar')} className="rounded text-blue-600 focus:ring-blue-500" />
                                    Habilitar Integración
                                </label>
                            </div>
                        </div>
                        <div className="bg-gray-50 p-4 rounded-lg border border-gray-200 flex flex-col justify-center items-center text-center">
                            <div className={`w-12 h-12 rounded-full flex items-center justify-center mb-2 ${credStatus === 'valid' ? 'bg-green-100 text-green-600' : credStatus === 'invalid' ? 'bg-red-100 text-red-600' : 'bg-blue-100 text-blue-600'}`}>
                                {credStatus === 'testing' ? <Loader2 className="animate-spin" /> : credStatus === 'valid' ? <CheckCircle /> : credStatus === 'invalid' ? <XCircle /> : <Zap />}
                            </div>
                            <h4 className="font-bold text-gray-800">Estado de Conexión</h4>
                            <p className="text-xs text-gray-500 mb-4 h-5">{credError || (credStatus === 'valid' ? 'Credenciales Válidas' : 'No verificado')}</p>
                            <button onClick={handleTestCredentials} disabled={credStatus === 'testing'} className="px-4 py-2 bg-white border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 active:scale-95 transition-all">
                                Probar Credenciales
                            </button>
                        </div>
                    </div>
                </div>

                {/* AI AGENT SECTION */}
                <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
                    <h3 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
                        <Bot className="w-5 h-5"/> Agente de IA (Chatbot)
                    </h3>
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm text-gray-600">Habilita el widget de chat flotante en la aplicación.</p>
                                <p className="text-xs text-gray-400">Requiere un webhook de N8n configurado.</p>
                            </div>
                            <label className="relative inline-flex items-center cursor-pointer">
                                <input 
                                    type="checkbox" 
                                    checked={!!localConfig.features.aiAgent} 
                                    onChange={() => toggleFeature('aiAgent')} 
                                    className="sr-only peer" 
                                />
                                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                            </label>
                        </div>

                        {localConfig.features.aiAgent && (
                            <div className="mt-4 pt-4 border-t border-gray-100 animate-in fade-in slide-in-from-top-2">
                                <label className="block text-sm font-medium text-gray-700 mb-1">Webhook URL del Agente</label>
                                <input 
                                    type="url" 
                                    value={localConfig.aiAgentWebhookUrl || ''} 
                                    onChange={e => updateLocal({ aiAgentWebhookUrl: e.target.value })} 
                                    className="block w-full rounded-md border-gray-300 shadow-sm border p-2 focus:ring-blue-500 text-sm" 
                                    placeholder="https://n8n.tu-dominio.com/webhook/chat-agent" 
                                />
                                <p className="text-xs text-gray-500 mt-1">
                                    Este webhook recibirá los mensajes del usuario y devolverá la respuesta generada por la IA.
                                    Usa la plantilla "Agente IA Completo" en la sección de Blueprints.
                                </p>
                            </div>
                        )}
                    </div>
                </div>

                {/* NOTIFICATION CHANNELS */}
                <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
                 <div className="flex justify-between items-center mb-4">
                     <h3 className="text-lg font-semibold flex items-center gap-2 text-gray-800">
                        <MessageSquare className="w-5 h-5"/> Canales de Notificación
                     </h3>
                 </div>
                 <p className="text-sm text-gray-500 mb-4">Activa los webhooks para conectar con N8n o tu propia API.</p>
                 <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <ReminderChannelCard label="email" icon={Mail} colorClass="blue" channelKey="email" config={localConfig} handleUpdateConfig={setLocalConfig} />
                    <ReminderChannelCard label="sms" icon={MessageSquare} colorClass="green" channelKey="sms" config={localConfig} handleUpdateConfig={setLocalConfig} />
                    <ReminderChannelCard label="whatsapp" icon={MessageCircle} colorClass="emerald" channelKey="whatsapp" config={localConfig} handleUpdateConfig={setLocalConfig} />
                 </div>
               </div>

                {/* API & N8n Section */}
                <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
                    <h3 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
                        <Cpu className="w-5 h-5"/> Generador de Blueprints N8n
                    </h3>
                    <p className="text-sm text-gray-500 mb-4">Copia estos flujos para importar en tu instancia de N8n y conectar con la API de AgendaGo.</p>
                    
                    <div className="flex flex-col md:flex-row gap-4 mb-4">
                        <div className="flex-1">
                            <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Seleccionar Plantilla</label>
                            <select 
                                value={selectedBlueprint} 
                                onChange={(e) => setSelectedBlueprint(e.target.value)}
                                className="w-full p-2 border border-gray-300 rounded-lg text-sm bg-gray-50"
                            >
                                {Object.entries(N8N_TEMPLATES).map(([key, tpl]) => (
                                    <option key={key} value={key}>{tpl.label}</option>
                                ))}
                            </select>
                            <div className="mt-2 text-xs text-gray-500 bg-blue-50 p-2 rounded border border-blue-100">
                                <Info size={12} className="inline mr-1 text-blue-500"/>
                                {N8N_TEMPLATES[selectedBlueprint as keyof typeof N8N_TEMPLATES]?.description}
                            </div>
                        </div>
                        <div className="flex-1">
                             <label className="block text-xs font-bold text-gray-500 uppercase mb-2">JSON del Workflow</label>
                             <div className="relative">
                                 <textarea 
                                    readOnly 
                                    className="w-full h-32 p-2 text-[10px] font-mono bg-gray-900 text-green-400 rounded-lg resize-none"
                                    value={N8N_TEMPLATES[selectedBlueprint as keyof typeof N8N_TEMPLATES]?.json.replace(/YOUR_SUPABASE_URL/g, apiCredentials.url || 'https://xxx.supabase.co').replace(/YOUR_SUPABASE_KEY/g, apiCredentials.key || 'ey...')}
                                 />
                                 <button 
                                    onClick={() => {
                                        const content = N8N_TEMPLATES[selectedBlueprint as keyof typeof N8N_TEMPLATES]?.json.replace(/YOUR_SUPABASE_URL/g, apiCredentials.url || 'https://xxx.supabase.co').replace(/YOUR_SUPABASE_KEY/g, apiCredentials.key || 'ey...');
                                        navigator.clipboard.writeText(content);
                                        showToast("JSON copiado al portapapeles");
                                    }}
                                    className="absolute top-2 right-2 p-1.5 bg-white/10 hover:bg-white/20 text-white rounded transition-colors"
                                    title="Copiar JSON"
                                 >
                                     <Copy size={14} />
                                 </button>
                             </div>
                        </div>
                    </div>
                </div>

                <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
                    <h3 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
                        <Database className="w-5 h-5"/> Conexión a Base de Datos
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="p-3 bg-gray-50 rounded border border-gray-200">
                            <span className="text-xs text-gray-400 uppercase font-bold block mb-1">Estado</span>
                            <span className={`text-sm font-bold flex items-center gap-2 ${isRealDb ? 'text-green-600' : 'text-orange-500'}`}>
                                {isRealDb ? <CheckCircle size={16}/> : <AlertCircle size={16}/>}
                                {isRealDb ? 'Conectado a Supabase' : 'Modo Local (Mock Data)'}
                            </span>
                        </div>
                        <div className="p-3 bg-gray-50 rounded border border-gray-200 overflow-hidden">
                             <span className="text-xs text-gray-400 uppercase font-bold block mb-1">URL del Proyecto</span>
                             <span className="text-xs font-mono text-gray-600 truncate block" title={apiCredentials.url}>{apiCredentials.url || 'No configurado'}</span>
                        </div>
                    </div>
                    
                    <div className="mt-6 border-t pt-6">
                        <h4 className="text-sm font-bold text-red-600 mb-2 flex items-center gap-2"><Trash2 size={16}/> Zona de Peligro</h4>
                        <p className="text-xs text-gray-500 mb-4">Estas acciones son destructivas y no se pueden deshacer.</p>
                        <button onClick={handleResetData} className="px-4 py-2 border border-red-200 bg-red-50 text-red-700 text-sm font-medium rounded-lg hover:bg-red-100 transition-colors">
                            Restaurar Valores de Fábrica
                        </button>
                    </div>
                </div>
             </div>
           )}

           {/* === SECURITY TAB === */}
           {adminTab === 'security' && (
             <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
               <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm max-w-xl">
                   <h3 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
                       <Lock className="w-5 h-5"/> Cambiar Contraseña Admin
                   </h3>
                   <div className="space-y-4">
                       <div>
                           <label className="block text-sm font-medium text-gray-700 mb-1">Contraseña Actual</label>
                           <input type="password" value={passForm.current} onChange={e => setPassForm({...passForm, current: e.target.value})} className="block w-full rounded-md border-gray-300 shadow-sm border p-2 focus:ring-blue-500" />
                       </div>
                       <div>
                           <label className="block text-sm font-medium text-gray-700 mb-1">Nueva Contraseña</label>
                           <input type="password" value={passForm.new} onChange={e => setPassForm({...passForm, new: e.target.value})} className="block w-full rounded-md border-gray-300 shadow-sm border p-2 focus:ring-blue-500" />
                       </div>
                       <div>
                           <label className="block text-sm font-medium text-gray-700 mb-1">Confirmar Nueva Contraseña</label>
                           <input type="password" value={passForm.confirm} onChange={e => setPassForm({...passForm, confirm: e.target.value})} className="block w-full rounded-md border-gray-300 shadow-sm border p-2 focus:ring-blue-500" />
                       </div>
                       <button onClick={handleChangePassword} disabled={!passForm.current || !passForm.new} className="w-full py-2 bg-blue-600 text-white font-bold rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50">
                           Actualizar Contraseña
                       </button>
                   </div>
               </div>
             </div>
           )}
           
           </div>
        </div>
     </div>
  );
}
