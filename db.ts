
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Appointment, Staff, Service, CompanyConfig, Client } from '../types';
import { MOCK_APPOINTMENTS, MOCK_STAFF, MOCK_SERVICES, DEFAULT_CONFIG, MOCK_CLIENTS } from '../constants';

// ==================================================================================
// CONFIGURACIÓN DE BASE DE DATOS REAL (SUPABASE)
// ==================================================================================

// Helper seguro para leer variables de entorno en distintos entornos de Build (Vite/CRA/Next)
const getEnv = (key: string): string | undefined => {
  let value: string | undefined;

  // 1. Intentar leer process.env (Create React App / Node / Vercel standard)
  try {
    if (typeof process !== 'undefined' && process.env) {
      value = process.env[`REACT_APP_${key}`] || process.env[`VITE_${key}`] || process.env[key];
    }
  } catch (e) {
    // process no definido
  }

  // 2. Intentar leer import.meta.env (Vite nativo)
  if (!value) {
    try {
      // @ts-ignore
      if (typeof import.meta !== 'undefined' && import.meta.env) {
        // @ts-ignore
        value = import.meta.env[`VITE_${key}`];
      }
    } catch (e) {
      // import.meta no soportado
    }
  }

  return value;
};

const SUPABASE_URL = getEnv('SUPABASE_URL') || ''; 
const SUPABASE_KEY = getEnv('SUPABASE_KEY') || ''; 

// Cambiar a true para conectar con la nube automáticamente si existen las claves
const USE_REAL_DB = !!(SUPABASE_URL && SUPABASE_KEY); 

let supabase: SupabaseClient | null = null;

if (USE_REAL_DB && SUPABASE_URL && SUPABASE_KEY) {
  console.log('[DB] Conectando a Supabase...');
  try {
    supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
  } catch (e) {
    console.error('[DB] Error inicializando Supabase:', e);
  }
} else {
  console.log('[DB] Usando modo local (Mock Data). Configura VITE_SUPABASE_URL en .env para usar base de datos real.');
}

// ==================================================================================
// CAPA DE SERVICIO
// ==================================================================================

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Helpers para LocalStorage
const getLS = <T>(key: string, defaultVal: T): T => {
  if (typeof window === 'undefined') return defaultVal;
  const stored = localStorage.getItem(key);
  return stored ? JSON.parse(stored) : defaultVal;
};
const setLS = (key: string, val: any) => {
  if (typeof window !== 'undefined') {
    localStorage.setItem(key, JSON.stringify(val));
  }
};

export const db = {
  isRealDb: () => !!supabase,
  
  getCredentials: () => ({
    url: SUPABASE_URL,
    key: SUPABASE_KEY ? `${SUPABASE_KEY.substring(0, 5)}...` : '' // Ocultar clave completa por seguridad en UI
  }),

  appointments: {
    list: async (): Promise<Appointment[]> => {
      if (supabase) {
        const { data, error } = await supabase.from('appointments').select('*');
        if (error) {
            console.error("Supabase error:", error);
            return [];
        }
        return data as Appointment[];
      }
      await delay(300); 
      return getLS('agenda_appointments', MOCK_APPOINTMENTS);
    },
    create: async (apt: Appointment): Promise<Appointment> => {
      if (supabase) {
        // N8n compatible: Ensure date/time format match DB
        const { data, error } = await supabase.from('appointments').insert([apt]).select();
        if (error) throw error;
        return data[0];
      }
      await delay(300);
      const current = getLS<Appointment[]>('agenda_appointments', MOCK_APPOINTMENTS);
      const updated = [...current, apt];
      setLS('agenda_appointments', updated);
      return apt;
    },
    update: async (apt: Appointment): Promise<Appointment> => {
      if (supabase) {
        const { error } = await supabase.from('appointments').update(apt).eq('id', apt.id);
        if (error) throw error;
        return apt;
      }
      await delay(300);
      const current = getLS<Appointment[]>('agenda_appointments', MOCK_APPOINTMENTS);
      const updated = current.map(a => a.id === apt.id ? apt : a);
      setLS('agenda_appointments', updated);
      return apt;
    },
    delete: async (id: string): Promise<void> => {
      if (supabase) {
        await supabase.from('appointments').delete().eq('id', id);
        return;
      }
      await delay(300);
      const current = getLS<Appointment[]>('agenda_appointments', MOCK_APPOINTMENTS);
      const updated = current.filter(a => a.id !== id);
      setLS('agenda_appointments', updated);
    },
    // Suscripción en tiempo real para integración con N8n
    subscribe: (callback: () => void) => {
      if (!supabase) return { unsubscribe: () => {} };
      
      const channel = supabase
        .channel('public:appointments')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'appointments' }, (payload) => {
          console.log('Cambio detectado desde API/N8n:', payload);
          callback();
        })
        .subscribe();

      return {
        unsubscribe: () => { supabase?.removeChannel(channel); }
      };
    }
  },

  clients: {
    list: async (): Promise<Client[]> => {
      if (supabase) {
        const { data, error } = await supabase.from('clients').select('*');
        if (error) return [];
        return data as Client[];
      }
      await delay(200);
      return getLS('agenda_clients', MOCK_CLIENTS);
    },
    save: async (client: Client): Promise<Client> => {
      if (supabase) {
        const { data } = await supabase.from('clients').upsert(client).select();
        return data?.[0] as Client;
      }
      await delay(300);
      const current = getLS<Client[]>('agenda_clients', MOCK_CLIENTS);
      const exists = current.find(c => c.id === client.id);
      let updated;
      if (exists) {
        updated = current.map(c => c.id === client.id ? client : c);
      } else {
        updated = [...current, client];
      }
      setLS('agenda_clients', updated);
      return client;
    },
    delete: async (id: string): Promise<void> => {
      if (supabase) {
        await supabase.from('clients').delete().eq('id', id);
        return;
      }
      await delay(300);
      const current = getLS<Client[]>('agenda_clients', MOCK_CLIENTS);
      setLS('agenda_clients', current.filter(c => c.id !== id));
    }
  },

  staff: {
    list: async (): Promise<Staff[]> => {
      if (supabase) {
         const { data, error } = await supabase.from('staff').select('*');
         if (error) return [];
         return data as Staff[];
      }
      await delay(200);
      return getLS('agenda_staff', MOCK_STAFF);
    },
    save: async (person: Staff): Promise<Staff> => {
      if (supabase) {
        const { data } = await supabase.from('staff').upsert(person).select();
        return data?.[0] as Staff;
      }
      await delay(300);
      const current = getLS<Staff[]>('agenda_staff', MOCK_STAFF);
      const exists = current.find(s => s.id === person.id);
      let updated;
      if (exists) {
        updated = current.map(s => s.id === person.id ? person : s);
      } else {
        updated = [...current, person];
      }
      setLS('agenda_staff', updated);
      return person;
    },
    delete: async (id: string): Promise<void> => {
      if(supabase) {
         await supabase.from('staff').delete().eq('id', id);
         return;
      }
      await delay(300);
      const current = getLS<Staff[]>('agenda_staff', MOCK_STAFF);
      setLS('agenda_staff', current.filter(s => s.id !== id));
    }
  },

  services: {
    list: async (): Promise<Service[]> => {
      if (supabase) {
         const { data } = await supabase.from('services').select('*');
         return data as Service[] || [];
      }
      await delay(200);
      return getLS('agenda_services', MOCK_SERVICES);
    },
    save: async (svc: Service): Promise<Service> => {
       if (supabase) {
        const { data } = await supabase.from('services').upsert(svc).select();
        return data?.[0] as Service;
      }
      await delay(300);
      const current = getLS<Service[]>('agenda_services', MOCK_SERVICES);
      const exists = current.find(s => s.id === svc.id);
      let updated;
      if (exists) {
        updated = current.map(s => s.id === svc.id ? svc : s);
      } else {
        updated = [...current, svc];
      }
      setLS('agenda_services', updated);
      return svc;
    },
    toggle: async (id: string): Promise<void> => {
        const current = getLS<Service[]>('agenda_services', MOCK_SERVICES);
        const updated = current.map(s => s.id === id ? {...s, active: !s.active} : s);
        setLS('agenda_services', updated);
    }
  },

  config: {
    get: async (): Promise<CompanyConfig> => {
      // Config usually stays local or separate table, keeping simple for now
      return getLS('agenda_config', DEFAULT_CONFIG);
    },
    save: async (cfg: CompanyConfig): Promise<CompanyConfig> => {
      setLS('agenda_config', cfg);
      return cfg;
    }
  }
};