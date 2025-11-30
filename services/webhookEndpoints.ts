
import { db } from './db';
import { Appointment, Service, Staff, Client } from '../types';
import { generateTimeSlots } from '../utils';

/**
 * Esta clase simula los controladores de una API REST.
 * En una arquitectura Serverless (Next.js/Vercel) o Express, estos serían tus route handlers.
 * N8n interactuará directamente con Supabase, pero esta lógica define qué debe hacer cada "endpoint".
 */

export const WebhookController = {
  
  // GET /api/webhook/business-info
  getBusinessInfo: async () => {
    const config = await db.config.get();
    return {
      companyName: config.companyName,
      currency: config.currency,
      timezone: config.timezone,
      workingHours: {
        start: config.startHour,
        end: config.endHour
      },
      contact: {
        email: "contacto@" + config.companyName.toLowerCase().replace(/\s/g, '') + ".com" // Simulado si no existe
      }
    };
  },

  // GET /api/webhook/services
  getServices: async () => {
    const services = await db.services.list();
    return services
      .filter(s => s.active)
      .map(s => ({
        id: s.id,
        name: s.name,
        price: s.price,
        duration: s.duration,
        description: `${s.name} - ${s.duration} min`
      }));
  },

  // GET /api/webhook/availability
  // Query params: ?date=YYYY-MM-DD&serviceId=xyz
  getAvailability: async (date: string, serviceId?: string) => {
    if (!date) throw new Error("Fecha requerida (YYYY-MM-DD)");
    
    const config = await db.config.get();
    const appointments = await db.appointments.list();
    const staffList = await db.staff.list();
    const activeStaff = staffList.filter(s => s.active);

    // Filtrar citas del día
    const dayAppointments = appointments.filter(a => a.date === date && a.status !== 'cancelled');

    // Generar slots base
    const allSlots = generateTimeSlots(config.startHour, config.endHour);
    const availableSlots: any[] = [];

    // Lógica simplificada de disponibilidad:
    // Si hay al menos un staff libre en ese horario, es un slot disponible.
    for (const time of allSlots) {
        // Cuántos staff están ocupados a esta hora
        const busyStaffCount = dayAppointments.filter(a => a.time === time).length;
        
        // Si hay más staff total que ocupados, hay hueco
        if (busyStaffCount < activeStaff.length) {
            availableSlots.push({
                time: time,
                date: date,
                availableStaffIds: activeStaff.map(s => s.id) // En una implementación real, filtraríamos qué IDs específicos están libres
            });
        }
    }

    return {
        date,
        totalSlots: allSlots.length,
        availableSlots: availableSlots.map(s => s.time)
    };
  },

  // POST /api/webhook/customer-lookup
  // Body: { phone: string } or { email: string }
  customerLookup: async (criteria: { phone?: string, email?: string }) => {
    const clients = await db.clients.list();
    let found = null;

    if (criteria.phone) {
        const cleanPhone = criteria.phone.replace(/\D/g, '');
        found = clients.find(c => c.phone.replace(/\D/g, '') === cleanPhone);
    } else if (criteria.email) {
        found = clients.find(c => c.email?.toLowerCase() === criteria.email.toLowerCase());
    }

    if (!found) return { found: false };

    // Buscar historial de citas
    const appointments = await db.appointments.list();
    const history = appointments.filter(a => 
        (found?.phone && a.clientPhone === found.phone) || 
        (found?.name && a.clientName === found.name)
    );

    return {
        found: true,
        client: {
            id: found.id,
            name: found.name,
            phone: found.phone,
            email: found.email,
            notes: found.notes
        },
        stats: {
            totalAppointments: history.length,
            lastVisit: history.sort((a,b) => b.date.localeCompare(a.date))[0]?.date || null
        }
    };
  },

  // POST /api/webhook/appointments/create
  createAppointment: async (data: Partial<Appointment>) => {
    // Validaciones mínimas
    if (!data.date || !data.time || !data.serviceId || !data.clientName) {
        throw new Error("Faltan datos obligatorios: date, time, serviceId, clientName");
    }

    // Asignar Staff si no viene (Round Robin simple o el primero disponible)
    if (!data.staffId) {
        const staffList = await db.staff.list();
        const activeStaff = staffList.filter(s => s.active);
        if (activeStaff.length > 0) {
            data.staffId = activeStaff[0].id; // Asigna al primero por defecto
        } else {
            throw new Error("No hay personal disponible");
        }
    }

    const services = await db.services.list();
    const service = services.find(s => s.id === data.serviceId);
    
    const newAppointment: Appointment = {
        id: Math.random().toString(36).substr(2, 9),
        clientName: data.clientName,
        clientPhone: data.clientPhone || '',
        clientEmail: data.clientEmail || '',
        serviceId: data.serviceId,
        staffId: data.staffId,
        date: data.date,
        time: data.time,
        duration: service?.duration || 30,
        price: service?.price || 0,
        status: 'confirmed',
        notes: data.notes || 'Creada vía Agente IA'
    };

    const created = await db.appointments.create(newAppointment);
    return { success: true, appointmentId: created.id, status: 'confirmed' };
  },

  // PUT /api/webhook/appointments/:id/update
  updateAppointment: async (id: string, data: Partial<Appointment>) => {
      const appointments = await db.appointments.list();
      const existing = appointments.find(a => a.id === id);
      
      if (!existing) throw new Error("Cita no encontrada");

      const updated = { ...existing, ...data };
      await db.appointments.update(updated);
      
      return { success: true, appointmentId: id, action: 'updated' };
  },

  // DELETE /api/webhook/appointments/:id/cancel
  cancelAppointment: async (id: string) => {
      const appointments = await db.appointments.list();
      const existing = appointments.find(a => a.id === id);
      
      if (!existing) throw new Error("Cita no encontrada");

      // Soft delete (marcar como cancelada) o Hard delete según preferencia
      // Aquí usamos update status a cancelled
      const updated = { ...existing, status: 'cancelled' as const };
      await db.appointments.update(updated);

      return { success: true, appointmentId: id, status: 'cancelled' };
  }
};
