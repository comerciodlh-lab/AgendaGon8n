
export type Role = 'admin' | 'staff';
export type AppointmentStatus = 'confirmed' | 'pending' | 'completed' | 'cancelled' | 'blocked';
export type ThemeColor = 'blue' | 'purple' | 'green' | 'orange' | 'slate';

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: Role;
  avatar: string;
  enabled: boolean;
}

export interface Staff extends User {
  active: boolean;
  specialties?: string[]; // IDs of services they can perform
  workStart?: string; // "09:00"
  workEnd?: string;   // "13:00"
  workStart2?: string; // "14:00" (Optional second shift start)
  workEnd2?: string;   // "18:00" (Optional second shift end)
  workDays?: number[]; // 0=Sunday, 1=Monday, ... 6=Saturday
}

export interface Client {
  id: string;
  name: string;
  phone: string;
  email?: string;
  notes?: string;
  firstVisit?: string; // ISO Date
  lastVisit?: string;  // ISO Date
}

export interface Service {
  id: string;
  name: string;
  duration: number; // in minutes
  price: number;
  active: boolean;
}

export interface AppointmentStyleRule {
  id: string;
  name: string;
  field: 'serviceId' | 'status' | 'clientName' | 'price' | 'staffId';
  operator: 'equals' | 'contains' | 'greater' | 'less';
  value: string;
  style: {
    backgroundColor: string;
    textColor: string;
  };
}

export interface Appointment {
  id: string;
  clientName: string;
  clientPhone: string;
  clientEmail?: string;
  serviceId: string;
  staffId: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  duration: number; // minutes
  price: number;
  status: AppointmentStatus;
  googleEventId?: string;
  notes?: string;
}

export interface ReminderChannelConfig {
  enabled: boolean;
  webhookUrl?: string; // URL del Webhook (N8n, Make, API propia)
  apiKey?: string;     // Token o Key opcional
}

export interface CompanyConfig {
  companyName: string;
  logoUrl?: string; // URL opcional del logo
  brandingSize?: 'small' | 'medium' | 'large'; // New: Control logo/text size
  theme: ThemeColor;
  darkMode?: boolean; // New Dark Mode toggle
  currency: string;
  timezone: string;
  startHour: number; // e.g., 8 for 08:00
  endHour: number; // e.g., 21 for 21:00
  adminPassword?: string;
  googleClientId?: string; // ID de Cliente OAuth
  googleApiKey?: string;   // API Key de Google
  aiAgentWebhookUrl?: string; // URL para el Agente de IA (Chat)
  features: {
    googleCalendar: boolean;
    onlineBooking: boolean;
    notifications: boolean;
    reports: boolean;
    apiIntegrations: boolean; // Toggle for API/N8n section
    aiAgent: boolean; // New: Toggle for Chat Widget
  };
  reminderChannels?: {
    email: ReminderChannelConfig;
    sms: ReminderChannelConfig;
    whatsapp: ReminderChannelConfig;
  };
  stylingRules?: AppointmentStyleRule[];
}

export interface GoogleCalendarEvent {
  summary: string;
  description: string;
  start: { dateTime: string; timeZone: string };
  end: { dateTime: string; timeZone: string };
}