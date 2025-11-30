
import { Appointment } from '../types';

// Declaraciones globales para TS
declare var gapi: any;
declare var google: any;

const SCOPES = 'https://www.googleapis.com/auth/calendar';
const DISCOVERY_DOC = 'https://www.googleapis.com/discovery/v1/apis/calendar/v3/rest';

let tokenClient: any;
let gapiInited = false;
let gisInited = false;
let initPromise: Promise<void> | null = null;

/**
 * Espera a que los scripts de Google se carguen en el DOM.
 */
const waitForGoogleScripts = (): Promise<void> => {
    return new Promise((resolve) => {
        const check = () => {
            if (typeof gapi !== 'undefined' && typeof google !== 'undefined') {
                resolve();
            } else {
                setTimeout(check, 100);
            }
        };
        check();
    });
};

/**
 * Valida las credenciales intentando inicializar el cliente.
 * Realiza comprobaciones de formato antes de llamar a la API.
 */
export const validateGoogleCredentials = async (apiKey: string, clientId: string): Promise<{ success: boolean; error?: string }> => {
    // 1. Validaciones estáticas (Formato)
    if (!apiKey?.trim()) return { success: false, error: "La API Key es obligatoria." };
    if (!clientId?.trim()) return { success: false, error: "El Client ID es obligatorio." };

    if (!apiKey.startsWith("AIza")) {
        return { success: false, error: "La API Key parece inválida (debe comenzar con 'AIza')." };
    }
    if (!clientId.includes(".apps.googleusercontent.com")) {
        return { success: false, error: "El Client ID no tiene el formato correcto (debe terminar en .apps.googleusercontent.com)." };
    }

    try {
        await waitForGoogleScripts();

        // 2. Validación dinámica (Intento de Inicialización)
        // Forzamos un intento de inicialización limpio para probar si Google acepta las llaves
        await new Promise<void>((resolve, reject) => {
            gapi.load('client', async () => {
                try {
                    // Intenta inicializar con la API Key. Si falla, es inválida.
                    await gapi.client.init({
                        apiKey: apiKey,
                        discoveryDocs: [DISCOVERY_DOC],
                    });
                    
                    // Inicializa el cliente de token para verificar formato del Client ID
                    // (Nota: Google no valida el Client ID completamente hasta que se intenta el login, 
                    // pero esto atrapa errores de formato básico).
                    google.accounts.oauth2.initTokenClient({
                        client_id: clientId,
                        scope: SCOPES,
                        callback: () => {}, // Dummy callback
                    });

                    resolve();
                } catch (err: any) {
                    reject(err);
                }
            });
        });

        return { success: true };
    } catch (e: any) {
        console.error("[Google Validation]", e);
        let msg = "Error desconocido al validar con Google.";
        
        if (e.result?.error?.message) {
            msg = `Google API Error: ${e.result.error.message}`;
            if (msg.includes("API key not valid")) msg = "La API Key es rechazada por Google (Inválida o restringida).";
        } else if (e.message) {
            msg = e.message;
        }

        if (msg.includes("client_id")) msg = "El Client ID tiene un formato incorrecto o no existe.";

        return { success: false, error: msg };
    }
};

/**
 * Inicializa los clientes de Google API y Identity Services.
 */
export const initGoogleClient = async (apiKey: string, clientId: string): Promise<void> => {
  if (!apiKey || !clientId) {
      console.warn("[Google] Credentials missing in config");
      return;
  }

  // If already trying to init, return the same promise
  if (initPromise) return initPromise;

  await waitForGoogleScripts();

  initPromise = new Promise((resolve, reject) => {
    const maybeResolve = () => {
        if (gapiInited && gisInited) {
            console.log("[Google] Clients initialized from: " + window.location.origin);
            resolve();
        }
    }

    gapi.load('client', async () => {
      try {
        await gapi.client.init({
          apiKey: apiKey,
          discoveryDocs: [DISCOVERY_DOC],
        });
        gapiInited = true;
        maybeResolve();
      } catch (err: any) {
        console.error("[Google] Error initializing GAPI client", err);
        // Important: If API Key is invalid, this throws. We should log it clearly.
        if (err.result && err.result.error) {
             console.error(`[Google] GAPI Error Details: ${err.result.error.message}`);
        }
        initPromise = null; // Reset promise on failure so we can try again later
        reject(err);
      }
    });

    try {
        tokenClient = google.accounts.oauth2.initTokenClient({
            client_id: clientId,
            scope: SCOPES,
            callback: (resp: any) => {
                if (resp.error) {
                    console.error("[Google] Token Init Error:", resp);
                    return;
                }
                // CRITICAL FIX: Explicitly set token on gapi client
                if (gapi.client) {
                    gapi.client.setToken(resp);
                    console.log("[Google] Token auto-assigned to GAPI client");
                }
            }, 
        });
        gisInited = true;
        maybeResolve();
    } catch (err) {
        console.error("[Google] Error initializing GIS client", err);
        initPromise = null; // Reset promise
        reject(err);
    }
  });

  return initPromise;
};

/**
 * Inicia el flujo de login (popup).
 */
export const googleLogin = (): Promise<boolean> => {
  return new Promise((resolve) => {
    // Check both clients
    if (!tokenClient || !gapiInited) {
        console.error("[Google] Clients not fully initialized.", { tokenClient: !!tokenClient, gapiInited });
        alert("El servicio de Google no se ha inicializado correctamente. Por favor verifica tu API Key y Client ID en la configuración.");
        resolve(false);
        return;
    }

    // Log origin for debugging mismatch errors
    console.log("[Google] Requesting Token from Origin:", window.location.origin);

    // Override callback for this specific login attempt
    tokenClient.callback = async (resp: any) => {
      if (resp.error !== undefined) {
        console.error("[Google] Auth Error:", resp);
        resolve(false);
        throw (resp);
      }
      
      console.log("[Google] Auth Response received", resp);

      // CRITICAL FIX: Explicitly set token on gapi client
      if (gapi.client) {
          gapi.client.setToken(resp);
          // Verify it was set
          const setToken = gapi.client.getToken();
          if (setToken) {
               console.log("[Google] Auth Success. Token Set on GAPI Client.");
               resolve(true);
          } else {
               console.error("[Google] Failed to set token on GAPI client.");
               resolve(false);
          }
      } else {
          console.error("[Google] GAPI client missing during auth callback.");
          resolve(false);
      }
    };

    if (gapi.client.getToken() === null) {
      tokenClient.requestAccessToken({prompt: 'consent'});
    } else {
      tokenClient.requestAccessToken({prompt: ''});
    }
  });
};

/**
 * Intenta restaurar la sesión silenciosamente si ya hay permisos concedidos.
 */
export const restoreGoogleSession = async (): Promise<boolean> => {
    if (!tokenClient) return false;
    
    return new Promise((resolve) => {
        try {
            // Intentar obtener token sin popup (solo funciona si ya se concedieron permisos previamente)
            tokenClient.callback = (resp: any) => {
                if (resp.error) {
                    console.warn("[Google] Silent restore failed:", resp.error);
                    resolve(false);
                } else {
                    // CRITICAL FIX: Explicitly set token on gapi client
                    if (gapi.client) {
                        gapi.client.setToken(resp);
                    }
                    console.log("[Google] Session silently restored.");
                    resolve(true);
                }
            };
            tokenClient.requestAccessToken({ prompt: 'none' });
        } catch (e) {
            console.error("[Google] Error restoring session", e);
            resolve(false);
        }
    });
};

export const googleLogout = () => {
  if (typeof gapi !== 'undefined' && gapi.client) {
      const token = gapi.client.getToken();
      if (token !== null && typeof google !== 'undefined') {
        google.accounts.oauth2.revoke(token.access_token);
        gapi.client.setToken('');
      }
  }
};

export const mockGoogleAuth = async (): Promise<boolean> => {
    return new Promise(resolve => setTimeout(() => resolve(true), 500));
};

const handleApiError = (e: any, action: string) => {
    console.error(`[GOOGLE API] Error ${action}`, e);
    
    // Log full error details for debugging
    if (e.result) console.error("API Result Error:", e.result);
    
    if (e.status === 401 || e.result?.error?.code === 401) {
        throw new Error("La sesión de Google ha expirado. Reconecta el calendario.");
    }
    if (e.status === 403 || e.result?.error?.code === 403) {
        throw new Error("Permisos insuficientes en Google Calendar.");
    }
    throw new Error(`Error Google Calendar: ${e.result?.error?.message || e.statusText || 'Desconocido'}`);
};

export const syncWithGoogleCalendar = async (appointment: Appointment, appName: string): Promise<string> => {
  // Check explicit conditions
  const gapiReady = typeof gapi !== 'undefined' && gapiInited;
  const clientReady = gapiReady && gapi.client;
  const tokenReady = clientReady && gapi.client.getToken();

  if (!tokenReady) {
      // Si estamos en modo mock (sin credenciales reales), devolvemos ID falso
      if (!gapiReady && (!tokenClient)) return `mock_g_id_${Date.now()}`;
      
      console.error("[Google] Sync Failed: Client not authenticated", { 
          gapiReady, 
          clientReady: !!clientReady, 
          tokenReady: !!tokenReady 
      });
      throw new Error("Google Client not authenticated (No Token). Try reconnecting.");
  }

  const startDateTime = new Date(`${appointment.date}T${appointment.time}:00`);
  const endDateTime = new Date(startDateTime.getTime() + appointment.duration * 60000);

  const event = {
    'summary': `${appName}: ${appointment.clientName}`,
    'description': `Servicio: ${appointment.serviceId}\nTel: ${appointment.clientPhone}\nNotas: ${appointment.notes || ''}`,
    'start': {
      'dateTime': startDateTime.toISOString(),
      'timeZone': Intl.DateTimeFormat().resolvedOptions().timeZone,
    },
    'end': {
      'dateTime': endDateTime.toISOString(),
      'timeZone': Intl.DateTimeFormat().resolvedOptions().timeZone,
    },
  };

  try {
      const request = gapi.client.calendar.events.insert({
        'calendarId': 'primary',
        'resource': event,
      });
      const response = await request;
      return response.result.id;
  } catch (e) {
      handleApiError(e, 'creating event');
      return '';
  }
};

export const updateGoogleCalendarEvent = async (appointment: Appointment, appName: string): Promise<void> => {
  if (!gapiInited || !gapi.client || !gapi.client.getToken() || !appointment.googleEventId) return;

  // Si es ID mock, no hacer nada
  if (appointment.googleEventId.startsWith('mock_')) return;

  const startDateTime = new Date(`${appointment.date}T${appointment.time}:00`);
  const endDateTime = new Date(startDateTime.getTime() + appointment.duration * 60000);

  const event = {
    'summary': `${appName}: ${appointment.clientName}`,
    'description': `Servicio: ${appointment.serviceId}\nTel: ${appointment.clientPhone}\nNotas: ${appointment.notes || ''}`,
    'start': {
      'dateTime': startDateTime.toISOString(),
      'timeZone': Intl.DateTimeFormat().resolvedOptions().timeZone,
    },
    'end': {
      'dateTime': endDateTime.toISOString(),
      'timeZone': Intl.DateTimeFormat().resolvedOptions().timeZone,
    },
  };

  try {
      await gapi.client.calendar.events.update({
        'calendarId': 'primary',
        'eventId': appointment.googleEventId,
        'resource': event,
      });
  } catch (e) {
      handleApiError(e, 'updating event');
  }
};

export const deleteFromGoogleCalendar = async (eventId: string): Promise<boolean> => {
    if (!gapiInited || !gapi.client || !gapi.client.getToken()) return true; // Asumimos éxito si no hay conexión real
    if (eventId.startsWith('mock_')) return true;

    try {
        await gapi.client.calendar.events.delete({
            'calendarId': 'primary',
            'eventId': eventId
        });
        return true;
    } catch (e: any) {
        if (e.status === 404 || e.result?.error?.code === 404) return true;
        handleApiError(e, 'deleting event');
        return false;
    }
}
