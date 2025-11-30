# 📘 Manual de Integración Avanzada - AgendaGo

Este documento detalla los procedimientos técnicos para configurar las integraciones externas de **AgendaGo**, incluyendo la sincronización con Google Calendar, la automatización de procesos mediante N8n y el despliegue del Agente de IA.

---

## 1. Integración con Google Calendar 📅

Para permitir que la aplicación cree, edite y elimine eventos en los calendarios de Google de los usuarios, es necesario configurar un proyecto en Google Cloud Platform (GCP).

### Paso 1: Configuración en Google Cloud Console

1.  Ve a [Google Cloud Console](https://console.cloud.google.com/).
2.  Crea un **Nuevo Proyecto** llamado "AgendaGo" (o el nombre de tu negocio).
3.  En el menú lateral, ve a **APIs y Servicios > Biblioteca**.
4.  Busca **"Google Calendar API"** y haz clic en **Habilitar**.
5.  Ve a **APIs y Servicios > Pantalla de consentimiento de OAuth**.
    *   Selecciona **Externo** (o Interno si usas Google Workspace empresarial).
    *   Rellena los datos obligatorios (Nombre de la App, emails de contacto).
    *   En **Permisos (Scopes)**, añade: `.../auth/calendar` (Ver, editar, compartir y eliminar calendarios).
    *   Añade a los usuarios de prueba si la app está en modo "Testing".
6.  Ve a **APIs y Servicios > Credenciales**.
    *   Haz clic en **Crear Credenciales > ID de cliente de OAuth**.
    *   Tipo de aplicación: **Aplicación web**.
    *   **IMPORTANTE: Orígenes autorizados de JavaScript**: Añade la URL EXACTA donde está alojada tu app (ej: `http://localhost:5173` o `https://tu-dominio.com`). No pongas una barra al final.
    *   Haz clic en **Crear**.
7.  Copia el **ID de Cliente**.
8.  En la misma pantalla de Credenciales, haz clic en **Crear Credenciales > Clave de API**.
9.  Copia la **Clave de API**.

### Paso 2: Configuración en AgendaGo

1.  Inicia sesión en AgendaGo como **Administrador**.
2.  Ve a **Configuración > Avanzado > Google Calendar**.
3.  Activa el interruptor ("toggle") para habilitar la función.
4.  Pega el **Google Client ID** y la **Google API Key** obtenidos en el paso anterior.
5.  Haz clic en **Guardar Cambios**.

### Solución de Problemas (FAQ)

**Problema: "Al conectar no muestra la URL" o la ventana se cierra sola.**
*   **Causa:** La URL desde donde abres la app no coincide con la lista de "Orígenes autorizados" en Google Cloud.
*   **Solución:**
    1.  Abre tu Panel de Administración > Avanzado > Google Calendar.
    2.  Verás un texto azul que dice "Tu origen actual es: ...".
    3.  Copia esa URL exactamente.
    4.  Pégala en la sección "Orígenes autorizados de JavaScript" de tu credencial en Google Cloud Console.

### Paso 3: Uso (Usuario Final)

1.  En la pantalla principal, aparecerá un botón **"Conectar con Google"**.
2.  El usuario debe iniciar sesión y conceder los permisos solicitados.
3.  Al crear o editar una cita, aparecerá un checkbox **"Sincronizar con Google Calendar"**.

---

## 2. Automatización con N8n (Webhooks) ⚡

AgendaGo puede enviar notificaciones en tiempo real a N8n, Make o Zapier cuando ocurren eventos clave (Cita creada, actualizada, cancelada).

### Configuración de Canales

1.  En tu herramienta de automatización (ej. N8n), crea un nodo **Webhook** (Método POST).
2.  Copia la URL del Webhook.
3.  En AgendaGo, ve a **Configuración > General > Canales de Notificación**.
4.  Activa el canal deseado (Email, SMS o WhatsApp). *Nota: Estos son nombres lógicos, tú defines qué hace el webhook realmente en N8n.*
5.  Pega la URL del Webhook en el campo correspondiente.
6.  Guarda los cambios.

### Estructura del Payload (JSON)

AgendaGo envía automáticamente un JSON "hidratado" (con todos los datos cruzados) para facilitar tu trabajo:

```json
{
  "event": "appointment.created",
  "timestamp": "2023-10-27T10:00:00Z",
  "data": {
    "appointment": { ...datos de la cita... },
    "client": { "name": "Juan", "phone": "555-0100", ... },
    "service": { "name": "Corte Caballero", "price": 25, ... },
    "staff": { "name": "Barbero 1", ... }
  },
  "channel": "whatsapp"
}
```

---

## 3. Agente de IA (Chatbot) 🤖

El sistema utiliza una arquitectura **RAG-Lite** optimizada para reducir costos y mejorar la precisión. En lugar de enviar todo el historial de citas a OpenAI, el agente utiliza **Herramientas (Tools)** en N8n para consultar la disponibilidad en tiempo real directamente desde Supabase.

### Paso 1: Importar el Workflow Optimizado

1.  Descarga o localiza el archivo `n8n-agent-optimized.json` en tu proyecto.
2.  En n8n, crea un nuevo workflow y selecciona **Import from File**.
3.  Carga el archivo JSON.

### Paso 2: Configurar Credenciales en N8n

Este paso es crítico para que el agente pueda "ver" tu calendario.

1.  **OpenAI:** Haz doble clic en el nodo `OpenAI Model` y configura tu API Key.
2.  **Supabase (Herramienta de Disponibilidad):**
    *   Haz doble clic en el nodo llamado **Tool: Check Availability**.
    *   En el campo **URL**, reemplaza `YOUR_SUPABASE_URL` con la URL de tu proyecto (ej. `https://xyz.supabase.co`).
    *   En la sección **Headers Parameters**, reemplaza `YOUR_SUPABASE_KEY` en los campos `apikey` y `Authorization` con tu **Anon Public Key**.
3.  **Configuración de CORS:**
    *   En el nodo inicial **Chat Webhook**, asegúrate de que las opciones de CORS permitan el dominio de tu aplicación (o `*` para desarrollo).

### Paso 3: Conectar AgendaGo con el Agente

1.  Activa el workflow en n8n (switch **Active**).
2.  Copia la **URL de Producción** del Webhook de N8n (ej: `https://n8n.tu-dominio.com/webhook/chat-agent`).
3.  En AgendaGo, ve a **Configuración > Avanzado > Agente IA**.
4.  Activa la función y pega la URL.
5.  Guarda los cambios.

### ¿Cómo funciona la arquitectura optimizada?

1.  **Usuario:** Pregunta "¿Tienes hueco mañana a las 10?".
2.  **App:** Envía el mensaje a N8n junto con la fecha/hora actual y la lista de servicios (Contexto ligero).
3.  **Agente (N8n):**
    *   Analiza la intención.
    *   Detecta que necesita verificar disponibilidad.
    *   Ejecuta la herramienta `check_availability` haciendo una petición GET a Supabase (`/rest/v1/appointments?date=eq.YYYY-MM-DD`).
    *   Supabase devuelve solo las horas ocupadas.
4.  **Agente:** Procesa los datos y responde: "A las 10:00 está ocupado, pero tengo libre a las 10:30. ¿Te agendo?".
5.  **Acción UI:** Si el usuario confirma, el Agente envía una instrucción especial (`OPEN_APPOINTMENT_MODAL`) que hace que la App abra el formulario de cita pre-rellenado.

---

## 4. API REST 🔌

Si deseas desarrollar integraciones personalizadas, AgendaGo expone los endpoints nativos de Supabase.

**Credenciales:**
Disponibles en **Configuración > Avanzado > API & N8n**.

**Endpoints Principales:**

| Método | Endpoint (Tabla) | Descripción |
| :--- | :--- | :--- |
| `GET` | `/rest/v1/appointments` | Listar citas. Usa `select=*` para todo. |
| `POST` | `/rest/v1/appointments` | Crear nueva cita. |
| `PATCH` | `/rest/v1/appointments?id=eq.{id}` | Modificar cita existente. |
| `DELETE` | `/rest/v1/appointments?id=eq.{id}` | Eliminar cita. |
| `GET` | `/rest/v1/clients` | Listar base de datos de clientes. |

*Nota: Para consultas complejas de disponibilidad, se recomienda usar la lógica interna de la aplicación o crear una Edge Function en Supabase.*