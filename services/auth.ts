
import { createClient } from '@supabase/supabase-js';

// Reutilizamos las variables de entorno definidas en db.ts o las leemos directamente
const getEnv = (key: string): string | undefined => {
  let value: string | undefined;
  try {
    if (typeof process !== 'undefined' && process.env) {
      value = process.env[`REACT_APP_${key}`] || process.env[`VITE_${key}`] || process.env[key];
    }
  } catch (e) {}
  if (!value) {
    try {
      // @ts-ignore
      if (typeof import.meta !== 'undefined' && import.meta.env) {
        // @ts-ignore
        value = import.meta.env[`VITE_${key}`];
      }
    } catch (e) {}
  }
  return value;
};

const SUPABASE_URL = getEnv('SUPABASE_URL') || '';
const SUPABASE_KEY = getEnv('SUPABASE_KEY') || '';

export const supabaseAuth = (SUPABASE_URL && SUPABASE_KEY) 
  ? createClient(SUPABASE_URL, SUPABASE_KEY) 
  : null;

export const authService = {
  signUp: async (email: string, password: string, name: string) => {
    if (!supabaseAuth) throw new Error("Supabase no configurado");
    
    const { data, error } = await supabaseAuth.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: name,
        }
      }
    });
    if (error) throw error;
    return data;
  },

  signIn: async (email: string, password: string) => {
    if (!supabaseAuth) throw new Error("Supabase no configurado");
    
    const { data, error } = await supabaseAuth.auth.signInWithPassword({
      email,
      password
    });
    if (error) throw error;
    return data;
  },

  signOut: async () => {
    if (!supabaseAuth) return;
    const { error } = await supabaseAuth.auth.signOut();
    if (error) throw error;
  },

  getUser: async () => {
    if (!supabaseAuth) return null;
    const { data } = await supabaseAuth.auth.getUser();
    return data.user;
  },

  getSession: async () => {
    if (!supabaseAuth) return null;
    const { data } = await supabaseAuth.auth.getSession();
    return data.session;
  }
};
