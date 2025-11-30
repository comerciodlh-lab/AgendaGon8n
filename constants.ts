
import { Appointment, CompanyConfig, Service, Staff, User, Client } from './types';

// Helper to generate dates relative to today
const getRelativeDate = (daysOffset: number) => {
  const date = new Date();
  date.setDate(date.getDate() + daysOffset);
  return date.toISOString().split('T')[0];
};

export const MOCK_SERVICES: Service[] = [
  { id: 's1', name: 'Corte Clásico', duration: 30, price: 25, active: true },
  { id: 's2', name: 'Afeitado Premium', duration: 30, price: 15, active: true },
  { id: 's3', name: 'Corte + Barba', duration: 60, price: 35, active: true },
  { id: 's4', name: 'Coloración', duration: 90, price: 60, active: true },
  { id: 's5', name: 'Consulta General', duration: 15, price: 0, active: true },
];

export const MOCK_STAFF: Staff[] = [
  { 
    id: 'st1', name: 'Juan Pérez', role: 'admin', email: 'juan@negocio.com', 
    phone: '555-0101', avatar: 'https://picsum.photos/100/100', enabled: true, active: true,
    workStart: '09:00', workEnd: '13:00', workStart2: '14:00', workEnd2: '18:00', workDays: [1, 2, 3, 4, 5, 6] // Mon-Sat with lunch break
  },
  { 
    id: 'st2', name: 'María García', role: 'staff', email: 'maria@negocio.com', 
    phone: '555-0202', avatar: 'https://picsum.photos/101/101', enabled: true, active: true,
    workStart: '10:00', workEnd: '14:00', workStart2: '15:00', workEnd2: '19:00', workDays: [1, 2, 3, 4, 5] // Mon-Fri with lunch break
  },
  { 
    id: 'st3', name: 'Carlos López', role: 'staff', email: 'carlos@negocio.com', 
    phone: '555-0303', avatar: 'https://picsum.photos/102/102', enabled: true, active: true,
    workStart: '08:00', workEnd: '14:00', workStart2: '', workEnd2: '', workDays: [1, 3, 5] // Mon, Wed, Fri (Continuous shift)
  },
];

export const MOCK_CLIENTS: Client[] = [
  { id: 'cl1', name: 'Roberto Gomez', phone: '555-9999', email: 'roberto@email.com', notes: 'Prefiere café sin azúcar' },
  { id: 'cl2', name: 'Ana Torres', phone: '555-8888', email: 'ana@email.com' },
];

export const MOCK_APPOINTMENTS: Appointment[] = [
  {
    id: 'apt1', clientName: 'Roberto Gomez', clientPhone: '555-9999', serviceId: 's1', staffId: 'st1',
    date: getRelativeDate(0), time: '09:00', duration: 30, price: 25, status: 'completed'
  },
  {
    id: 'apt2', clientName: 'Ana Torres', clientPhone: '555-8888', serviceId: 's3', staffId: 'st1',
    date: getRelativeDate(0), time: '10:00', duration: 60, price: 35, status: 'confirmed', googleEventId: 'mock_g_id_1'
  },
  {
    id: 'apt3', clientName: 'Luis Diaz', clientPhone: '555-7777', serviceId: 's2', staffId: 'st2',
    date: getRelativeDate(0), time: '11:30', duration: 30, price: 15, status: 'pending'
  },
  {
    id: 'apt4', clientName: 'Elena White', clientPhone: '555-6666', serviceId: 's4', staffId: 'st3',
    date: getRelativeDate(1), time: '14:00', duration: 90, price: 60, status: 'confirmed'
  },
];

export const DEFAULT_CONFIG: CompanyConfig = {
  companyName: 'AgendaGo',
  logoUrl: '', // URL opcional del logo
  brandingSize: 'small', // small (100%), medium (125%), large (150%)
  theme: 'blue',
  darkMode: false,
  currency: 'EUR',
  timezone: 'Europe/Madrid',
  startHour: 8,
  endHour: 20,
  adminPassword: 'admin',
  googleClientId: '',
  googleApiKey: '',
  aiAgentWebhookUrl: '',
  features: {
    googleCalendar: true,
    onlineBooking: false,
    notifications: true,
    reports: true,
    apiIntegrations: true,
    aiAgent: true,
  },
  reminderChannels: {
    email: { enabled: false, webhookUrl: '' },
    sms: { enabled: false, webhookUrl: '' },
    whatsapp: { enabled: false, webhookUrl: '' },
  },
  stylingRules: []
};

export const THEME_CLASSES = {
  blue: { bg: 'bg-blue-600', text: 'text-blue-600', border: 'border-blue-600', hover: 'hover:bg-blue-700', light: 'bg-blue-50', ring: 'ring-blue-600' },
  purple: { bg: 'bg-purple-600', text: 'text-purple-600', border: 'border-purple-600', hover: 'hover:bg-purple-700', light: 'bg-purple-50', ring: 'ring-purple-600' },
  green: { bg: 'bg-emerald-600', text: 'text-emerald-600', border: 'border-emerald-600', hover: 'hover:bg-emerald-700', light: 'bg-emerald-50', ring: 'ring-emerald-600' },
  orange: { bg: 'bg-orange-600', text: 'text-orange-600', border: 'border-orange-600', hover: 'hover:bg-orange-700', light: 'bg-orange-50', ring: 'ring-orange-600' },
  slate: { bg: 'bg-slate-700', text: 'text-slate-700', border: 'border-slate-700', hover: 'hover:bg-slate-800', light: 'bg-slate-100', ring: 'ring-slate-700' },
};
