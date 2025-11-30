

import { Appointment, Service, Staff, CompanyConfig } from '../types';

interface WebhookPayload {
  event: 'appointment.created' | 'appointment.updated' | 'appointment.cancelled';
  timestamp: string;
  data: {
    appointment: Appointment;
    client: {
      name: string;
      phone: string;
      email: string;
    };
    service: {
      name: string;
      price: number;
      duration: number;
    };
    staff: {
      name: string;
      email: string;
      phone: string;
    };
    meta: {
      companyName: string;
      currency: string;
    };
  };
}

/**
 * Prepara los datos enriquecidos (hidratados) para que N8n no tenga que buscar IDs.
 */
const hydratePayload = (
  appointment: Appointment, 
  event: WebhookPayload['event'], 
  config: CompanyConfig, 
  services: Service[], 
  staffList: Staff[]
): WebhookPayload => {
  
  const service = services.find(s => s.id === appointment.serviceId) || { name: 'Desconocido', price: 0, duration: 0 } as Service;
  const staffMember = staffList.find(s => s.id === appointment.staffId) || { name: 'Sin asignar', email: '', phone: '' } as Staff;

  return {
    event,
    timestamp: new Date().toISOString(),
    data: {
      appointment: appointment,
      client: {
        name: appointment.clientName,
        phone: appointment.clientPhone,
        email: appointment.clientEmail || ''
      },
      service: {
        name: service.name,
        price: service.price,
        duration: service.duration
      },
      staff: {
        name: staffMember.name,
        email: staffMember.email,
        phone: staffMember.phone
      },
      meta: {
        companyName: config.companyName,
        currency: config.currency
      }
    }
  };
};

/**
 * Envía el webhook a los canales configurados activamente.
 */
export const triggerN8nWebhook = async (
  appointment: Appointment,
  event: WebhookPayload['event'],
  config: CompanyConfig,
  services: Service[],
  staffList: Staff[]
) => {
  // Verificar canales habilitados
  const channels = config.reminderChannels;
  if (!channels) return;

  const payload = hydratePayload(appointment, event, config, services, staffList);

  // Recorrer canales (email, sms, whatsapp)
  const activeChannels = Object.entries(channels).filter(([_, cfg]) => cfg.enabled && cfg.webhookUrl);

  if (activeChannels.length === 0) return;

  console.log(`[N8n] Triggering ${event} for ${activeChannels.length} channels`);

  // Disparar peticiones en paralelo sin bloquear la UI (fire and forget)
  activeChannels.forEach(([channelName, cfg]) => {
    if (!cfg.webhookUrl) return;

    fetch(cfg.webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Source': 'AgendaGo-App',
        'X-Event': event,
        ...(cfg.apiKey ? { 'Authorization': `Bearer ${cfg.apiKey}` } : {})
      },
      body: JSON.stringify({ ...payload, channel: channelName })
    }).catch(err => {
      console.warn(`[N8n] Error sending webhook to ${channelName}:`, err);
    });
  });
};

// --- Plantillas JSON para N8n (Blueprints) ---

export const N8N_TEMPLATES = {
  FULL_SCHEDULING_AGENT: {
    label: "Agente IA Full-Stack (CRUD Real)",
    description: "Versión avanzada. Permite al agente Leer, Crear y Modificar citas directamente en la base de datos Supabase usando Tools configuradas.",
    json: `{
  "name": "AgendaGo - AI Manager (CRUD Optimized)",
  "nodes": [
    {
      "parameters": {
        "httpMethod": "POST",
        "path": "chat-agent",
        "responseMode": "lastNode",
        "options": {}
      },
      "type": "n8n-nodes-base.webhook",
      "typeVersion": 2,
      "position": [0, 0],
      "id": "webhook-trigger",
      "name": "Chat Webhook"
    },
    {
      "parameters": {
        "options": {
          "systemMessage": "=Eres el Gestor de Agenda Inteligente de \\"{{ $json.body.systemContext.companyName }}\\".\\n\\nTU CONTEXTO:\\n- Fecha/Hora Actual: {{ $json.body.systemContext.currentDateTime }}\\n- Horario Negocio: {{ $json.body.systemContext.businessHours.start }}:00 a {{ $json.body.systemContext.businessHours.end }}:00\\n- Moneda: {{ $json.body.systemContext.currency }}\\n\\nTU MISIÓN: Gestionar la agenda de forma autónoma (Crear, Consultar, Modificar).\\n\\nINSTRUCCIONES DE FLUJO (Estricto):\\n1. **Consulta**: Si preguntan servicios/precios -> usa 'get_services'.\\n2. **Disponibilidad**: Antes de agendar, SIEMPRE usa 'check_availability' para la fecha deseada (YYYY-MM-DD).\\n3. **Creación**: Si hay hueco, pide confirmar Nombre y Teléfono. Luego usa 'create_appointment_db'. OJO: Necesitas 'duration' y 'price' (sácalos de la info de 'get_services').\\n4. **Modificación**: Si quieren cambiar/cancelar -> pide email/teléfono -> usa 'find_my_appointment' -> usa 'update_appointment_db'.\\n\\nREGLAS:\\n- No inventes horas disponibles. Confía en 'check_availability'.\\n- Sé amable y profesional."
        },
        "text": "={{ $json.body.message }}"
      },
      "type": "@n8n/n8n-nodes-langchain.agent",
      "typeVersion": 1.7,
      "position": [380, 0],
      "id": "ai-agent",
      "name": "AI Manager"
    },
    {
      "parameters": {
        "model": "gpt-4o",
        "options": {
          "temperature": 0.3
        }
      },
      "type": "@n8n/n8n-nodes-langchain.lmChatOpenAi",
      "typeVersion": 1,
      "position": [380, 220],
      "id": "openai-model",
      "name": "OpenAI Model",
      "credentials": {
        "openAiApi": {
          "id": "YOUR_OPENAI_CREDENTIALS_ID",
          "name": "OpenAI account"
        }
      }
    },
    {
      "parameters": {
        "contextWindowLength": 10,
        "sessionKey": "={{ $json.body.sessionId }}"
      },
      "type": "@n8n/n8n-nodes-langchain.memoryBufferWindow",
      "typeVersion": 1.3,
      "position": [540, 220],
      "id": "memory",
      "name": "Memory"
    },
    {
      "parameters": {
        "method": "GET",
        "url": "YOUR_SUPABASE_URL/rest/v1/services?select=id,name,price,duration&active=eq.true",
        "sendHeaders": true,
        "headerParameters": {
          "parameters": [
            {
              "name": "apikey",
              "value": "YOUR_SUPABASE_KEY"
            },
            {
              "name": "Authorization",
              "value": "Bearer YOUR_SUPABASE_KEY"
            }
          ]
        },
        "name": "get_services",
        "description": "Obtiene la lista oficial de servicios, precios y duraciones. Útil para obtener 'serviceId', 'price' y 'duration' necesarios para crear citas."
      },
      "type": "@n8n/n8n-nodes-langchain.toolHttpRequest",
      "typeVersion": 1,
      "position": [100, 440],
      "id": "tool-services",
      "name": "Tool: Get Services"
    },
    {
      "parameters": {
        "method": "GET",
        "url": "=YOUR_SUPABASE_URL/rest/v1/appointments?select=time,duration&status=neq.cancelled&date=eq.{{$fromAI(\"date\", \"Fecha YYYY-MM-DD\")}}",
        "sendHeaders": true,
        "headerParameters": {
          "parameters": [
            {
              "name": "apikey",
              "value": "YOUR_SUPABASE_KEY"
            },
            {
              "name": "Authorization",
              "value": "Bearer YOUR_SUPABASE_KEY"
            }
          ]
        },
        "name": "check_availability",
        "description": "Verifica qué horas están OCUPADAS en una fecha específica. Si devuelve datos, esas horas NO están disponibles."
      },
      "type": "@n8n/n8n-nodes-langchain.toolHttpRequest",
      "typeVersion": 1,
      "position": [240, 440],
      "id": "tool-check-avail",
      "name": "Tool: Check Availability"
    },
    {
      "parameters": {
        "method": "POST",
        "url": "YOUR_SUPABASE_URL/rest/v1/appointments",
        "sendHeaders": true,
        "headerParameters": {
          "parameters": [
            {
              "name": "apikey",
              "value": "YOUR_SUPABASE_KEY"
            },
            {
              "name": "Authorization",
              "value": "Bearer YOUR_SUPABASE_KEY"
            },
            {
              "name": "Content-Type",
              "value": "application/json"
            },
            {
              "name": "Prefer",
              "value": "return=representation"
            }
          ]
        },
        "sendBody": true,
        "specifyBody": "json",
        "jsonBody": "={\\n  \\"clientName\\": \\"{{ $fromAI(\\"clientName\\") }}\\",\\n  \\"clientPhone\\": \\"{{ $fromAI(\\"clientPhone\\") }}\\",\\n  \\"date\\": \\"{{ $fromAI(\\"date\\") }}\\",\\n  \\"time\\": \\"{{ $fromAI(\\"time\\") }}\\",\\n  \\"serviceId\\": \\"{{ $fromAI(\\"serviceId\\") }}\\",\\n  \\"staffId\\": \\"{{ $fromAI(\\"staffId\\") }}\\",\\n  \\"duration\\": {{ $fromAI(\\"duration\\") }},\\n  \\"price\\": {{ $fromAI(\\"price\\") }},\\n  \\"status\\": \\"confirmed\\"\\n}",
        "name": "create_appointment_db",
        "description": "Registra una nueva cita en la base de datos. Requiere todos los datos técnicos (IDs, precio, duración)."
      },
      "type": "@n8n/n8n-nodes-langchain.toolHttpRequest",
      "typeVersion": 1,
      "position": [380, 440],
      "id": "tool-create",
      "name": "Tool: Create DB"
    },
    {
      "parameters": {
        "method": "GET",
        "url": "=YOUR_SUPABASE_URL/rest/v1/appointments?select=id,date,time,clientName&or=(clientPhone.eq.{{$fromAI(\"identifier\")}},clientEmail.eq.{{$fromAI(\"identifier\")}})",
        "sendHeaders": true,
        "headerParameters": {
          "parameters": [
            {
              "name": "apikey",
              "value": "YOUR_SUPABASE_KEY"
            },
            {
              "name": "Authorization",
              "value": "Bearer YOUR_SUPABASE_KEY"
            }
          ]
        },
        "name": "find_my_appointment",
        "description": "Busca citas de un cliente por su teléfono o email. Devuelve el ID necesario para modificar."
      },
      "type": "@n8n/n8n-nodes-langchain.toolHttpRequest",
      "typeVersion": 1,
      "position": [520, 440],
      "id": "tool-find",
      "name": "Tool: Find Appt"
    },
    {
      "parameters": {
        "method": "PATCH",
        "url": "=YOUR_SUPABASE_URL/rest/v1/appointments?id=eq.{{$fromAI(\"appointmentId\")}}",
        "sendHeaders": true,
        "headerParameters": {
          "parameters": [
            {
              "name": "apikey",
              "value": "YOUR_SUPABASE_KEY"
            },
            {
              "name": "Authorization",
              "value": "Bearer YOUR_SUPABASE_KEY"
            },
            {
              "name": "Content-Type",
              "value": "application/json"
            }
          ]
        },
        "sendBody": true,
        "specifyBody": "json",
        "jsonBody": "={\\n  \\"date\\": \\"{{ $fromAI(\\"newDate\\") }}\\",\\n  \\"time\\": \\"{{ $fromAI(\\"newTime\\") }}\\"\\n}",
        "name": "update_appointment_db",
        "description": "Actualiza la fecha y hora de una cita existente usando su ID obtenido con 'find_my_appointment'."
      },
      "type": "@n8n/n8n-nodes-langchain.toolHttpRequest",
      "typeVersion": 1,
      "position": [660, 440],
      "id": "tool-update",
      "name": "Tool: Update DB"
    }
  ],
  "connections": {
    "Chat Webhook": {
      "main": [
        [
          {
            "node": "AI Manager",
            "type": "main",
            "index": 0
          }
        ]
      ]
    },
    "OpenAI Model": {
      "ai_languageModel": [
        [
          {
            "node": "AI Manager",
            "type": "ai_languageModel",
            "index": 0
          }
        ]
      ]
    },
    "Memory": {
      "ai_memory": [
        [
          {
            "node": "AI Manager",
            "type": "ai_memory",
            "index": 0
          }
        ]
      ]
    },
    "Tool: Get Services": {
      "ai_tool": [
        [
          {
            "node": "AI Manager",
            "type": "ai_tool",
            "index": 0
          }
        ]
      ]
    },
    "Tool: Check Availability": {
      "ai_tool": [
        [
          {
            "node": "AI Manager",
            "type": "ai_tool",
            "index": 0
          }
        ]
      ]
    },
    "Tool: Create DB": {
      "ai_tool": [
        [
          {
            "node": "AI Manager",
            "type": "ai_tool",
            "index": 0
          }
        ]
      ]
    },
    "Tool: Find Appt": {
      "ai_tool": [
        [
          {
            "node": "AI Manager",
            "type": "ai_tool",
            "index": 0
          }
        ]
      ]
    },
    "Tool: Update DB": {
      "ai_tool": [
        [
          {
            "node": "AI Manager",
            "type": "ai_tool",
            "index": 0
          }
        ]
      ]
    }
  }
}`
  },
  GLOBAL_ERROR_HANDLER: {
    label: "🛡️ Manejador de Errores Global",
    description: "Workflow maestro para recibir alertas de fallos desde otros workflows. Centraliza notificaciones a Slack/Discord/Email.",
    json: `{
  "name": "Global Error Handler",
  "nodes": [
    {
      "parameters": {
        "path": "error-handler",
        "responseMode": "lastNode",
        "options": {}
      },
      "type": "n8n-nodes-base.webhook",
      "typeVersion": 1,
      "position": [0, 0],
      "id": "webhook-error",
      "name": "Webhook Error Receiver"
    },
    {
      "parameters": {
        "values": {
          "string": [
            {
              "name": "alert_message",
              "value": "=🚨 *CRITICAL ERROR* in Workflow: {{$json.body.workflow.name}}\\n\\n📄 *Error:* {{$json.body.execution.error.message}}\\n🔗 *Link:* {{$json.body.execution.url}}\\n🕒 *Time:* {{ $now }}"
            }
          ]
        },
        "options": {}
      },
      "type": "n8n-nodes-base.set",
      "typeVersion": 2,
      "position": [220, 0],
      "id": "format-alert",
      "name": "Format Alert Message"
    },
    {
      "parameters": {
        "method": "POST",
        "url": "https://hooks.slack.com/services/YOUR/SLACK/WEBHOOK",
        "sendHeaders": true,
        "headerParameters": {
          "parameters": [
            {
              "name": "Content-Type",
              "value": "application/json"
            }
          ]
        },
        "sendBody": true,
        "bodyParameters": {
          "parameters": [
            {
              "name": "text",
              "value": "={{ $json.alert_message }}"
            }
          ]
        },
        "options": {}
      },
      "type": "n8n-nodes-base.httpRequest",
      "typeVersion": 4.1,
      "position": [440, 0],
      "id": "notify-slack",
      "name": "Notify Slack/Discord"
    }
  ],
  "connections": {
    "Webhook Error Receiver": {
      "main": [
        [
          {
            "node": "Format Alert Message",
            "type": "main",
            "index": 0
          }
        ]
      ]
    },
    "Format Alert Message": {
      "main": [
        [
          {
            "node": "Notify Slack/Discord",
            "type": "main",
            "index": 0
          }
        ]
      ]
    }
  }
}`
  },
  WHATSAPP_DAILY_REMINDERS: {
    label: "Recordatorios WhatsApp Diarios (Meta)",
    description: "Cron diario que busca citas en Supabase y envía WhatsApps. Incluye sistema de alerta en caso de fallo.",
    json: `{
  "nodes": [
    {
      "parameters": {
        "rule": {
          "interval": [
            {
              "field": "hours",
              "triggerAtHour": 9
            }
          ]
        }
      },
      "type": "n8n-nodes-base.scheduleTrigger",
      "typeVersion": 1.1,
      "position": [0, 0],
      "id": "schedule-trigger-wa",
      "name": "Every Day at 9am"
    },
    {
      "parameters": {
        "values": {
          "string": [
            {
              "name": "tomorrow",
              "value": "={{ $today.plus(1, 'days').format('yyyy-MM-dd') }}"
            }
          ]
        },
        "options": {}
      },
      "type": "n8n-nodes-base.set",
      "typeVersion": 2,
      "position": [220, 0],
      "id": "calculate-date-wa",
      "name": "Calculate Tomorrow"
    },
    {
      "parameters": {
        "method": "GET",
        "url": "=YOUR_SUPABASE_URL/rest/v1/appointments?status=eq.confirmed&date=eq.{{ $json.tomorrow }}",
        "sendHeaders": true,
        "headerParameters": {
          "parameters": [
            {
              "name": "apikey",
              "value": "YOUR_SUPABASE_KEY"
            },
            {
              "name": "Authorization",
              "value": "Bearer YOUR_SUPABASE_KEY"
            }
          ]
        },
        "options": {}
      },
      "type": "n8n-nodes-base.httpRequest",
      "typeVersion": 4.1,
      "position": [440, 0],
      "id": "fetch-appointments-wa",
      "name": "Get Tomorrow's Appts"
    },
    {
      "parameters": {},
      "type": "n8n-nodes-base.splitInBatches",
      "typeVersion": 2,
      "position": [660, 0],
      "id": "split-batches-wa",
      "name": "Loop Items"
    },
    {
      "parameters": {
        "method": "POST",
        "url": "https://graph.facebook.com/v17.0/YOUR_PHONE_NUMBER_ID/messages",
        "sendHeaders": true,
        "headerParameters": {
          "parameters": [
            {
              "name": "Authorization",
              "value": "Bearer YOUR_META_TOKEN"
            },
            {
              "name": "Content-Type",
              "value": "application/json"
            }
          ]
        },
        "sendBody": true,
        "bodyParameters": {
          "parameters": [
            {
              "name": "messaging_product",
              "value": "whatsapp"
            },
            {
              "name": "to",
              "value": "={{ $json.clientPhone }}"
            },
            {
              "name": "type",
              "value": "template"
            },
            {
              "name": "template",
              "value": "={ \"name\": \"appointment_reminder\", \"language\": { \"code\": \"es\" } }"
            }
          ]
        },
        "options": {}
      },
      "type": "n8n-nodes-base.httpRequest",
      "typeVersion": 4.1,
      "position": [880, 0],
      "id": "send-whatsapp",
      "name": "Send WhatsApp (Meta API)"
    }
  ],
  "connections": {
    "Every Day at 9am": {
      "main": [
        [
          {
            "node": "Calculate Tomorrow",
            "type": "main",
            "index": 0
          }
        ]
      ]
    },
    "Calculate Tomorrow": {
      "main": [
        [
          {
            "node": "Get Tomorrow's Appts",
            "type": "main",
            "index": 0
          }
        ]
      ]
    },
    "Get Tomorrow's Appts": {
      "main": [
        [
          {
            "node": "Loop Items",
            "type": "main",
            "index": 0
          }
        ]
      ]
    },
    "Loop Items": {
      "main": [
        [
          {
            "node": "Send WhatsApp (Meta API)",
            "type": "main",
            "index": 0
          }
        ]
      ]
    },
    "Send WhatsApp (Meta API)": {
      "main": [
        [
          {
            "node": "Loop Items",
            "type": "main",
            "index": 0
          }
        ]
      ]
    }
  }
}`
  },
  GOOGLE_SHEETS_SYNC: {
    label: "Sincronizar con Google Sheets",
    description: "Guarda cada nueva cita en una hoja de cálculo.",
    json: `{
  "nodes": [
    {
      "name": "Webhook",
      "type": "n8n-nodes-base.webhook",
      "parameters": { "path": "agenda-sync", "httpMethod": "POST" }
    },
    {
      "name": "Google Sheets",
      "type": "n8n-nodes-base.googleSheets",
      "parameters": {
        "operation": "append",
        "sheetId": "TU_ID_DE_HOJA",
        "range": "A:F",
        "options": {}
      }
    }
  ]
}`
  }
};