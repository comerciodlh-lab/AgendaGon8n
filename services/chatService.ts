
import { CompanyConfig, Service, Staff, Appointment } from '../types';

export interface ChatMessage {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  timestamp: Date;
  action?: {
    type: 'OPEN_APPOINTMENT_MODAL' | 'NAVIGATE';
    data?: any;
  };
}

export interface ChatContext {
  services: Service[];
  staff: Staff[];
  appointments: Appointment[]; 
  config: CompanyConfig;
}

/**
 * Sends a message to the N8n AI Agent.
 * OPTIMIZED: Uses RAG-Lite approach. We send minimal context and rely on N8n Tools
 * to fetch real-time data from Supabase.
 */
export const sendMessageToAgent = async (
  message: string, 
  history: ChatMessage[], 
  context: ChatContext,
  webhookUrl: string
): Promise<ChatMessage> => {

  if (!webhookUrl) {
    // Simulacion si no hay URL configurada
    await new Promise(r => setTimeout(r, 1000));
    return {
      id: Date.now().toString(),
      sender: 'bot',
      text: "Hola. Para que pueda responderte inteligentemente, por favor configura la URL del Webhook de N8n en el Panel de Administración > API.",
      timestamp: new Date()
    };
  }

  // Preparar payload de contexto optimizado
  // Solo enviamos datos estáticos (Servicios/Staff/Config)
  // Las citas (Appointments) SE ELIMINAN del payload para ahorrar tokens y garantizar datos frescos vía Tools.
  const simplifiedServices = context.services.filter(s => s.active).map(s => ({ id: s.id, name: s.name, price: s.price, duration: s.duration }));
  const simplifiedStaff = context.staff.filter(s => s.active).map(s => ({ id: s.id, name: s.name, role: s.role }));
  
  // Fecha y hora actual del cliente para que el bot entienda "hoy", "mañana", "esta tarde"
  // Esto evita alucinaciones temporales.
  const now = new Date();
  const timeZone = context.config.timezone || 'UTC';
  
  const currentDateTime = now.toLocaleString('es-ES', { 
      timeZone: timeZone, 
      dateStyle: 'full', 
      timeStyle: 'short' 
  });
  
  // ISO Date en la zona horaria del negocio (importante para filtrar DB)
  // Hack simple para obtener YYYY-MM-DD en la zona correcta
  const localIsoDate = new Intl.DateTimeFormat('en-CA', { timeZone }).format(now); // en-CA da YYYY-MM-DD

  const payload = {
    sessionId: 'session-' + localIsoDate, // Session ID simple
    message: message,
    history: history.slice(-6).map(h => ({ role: h.sender, content: h.text })), // Últimos 6 mensajes
    systemContext: {
      companyName: context.config.companyName,
      currency: context.config.currency,
      timezone: timeZone,
      currentDateTime: currentDateTime, // Ej: "lunes, 27 de octubre de 2023, 10:30"
      currentDateISO: localIsoDate,     // Ej: "2023-10-27"
      businessHours: { start: context.config.startHour, end: context.config.endHour },
      services: simplifiedServices,
      staff: simplifiedStaff
      // busySlots ELIMINADO: El agente debe usar la herramienta 'check_availability'
    }
  };

  try {
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Source': 'AgendaGo-Chat'
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      throw new Error(`Error ${response.status}: ${response.statusText}`);
    }

    const data = await response.json();
    
    // N8n debe devolver un JSON con { output: "texto respuesta", action: {...} }
    const botText = data.output || data.text || data.message || "Entendido.";
    
    // Detectar acción (si el LLM decide agendar)
    let action = data.action;

    return {
      id: Date.now().toString(),
      sender: 'bot',
      text: botText,
      timestamp: new Date(),
      action: action
    };

  } catch (error) {
    console.error("Agent Error:", error);
    return {
      id: Date.now().toString(),
      sender: 'bot',
      text: "Lo siento, tuve un problema conectando con mi cerebro en la nube. Por favor intenta de nuevo en unos segundos.",
      timestamp: new Date()
    };
  }
};
