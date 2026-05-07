# ChatBot Multitenant - Sistema de IA para WhatsApp e Instagram

## 🚀 Descripción General

Sistema de IA multitenant de nivel producción que gestiona conversaciones inteligentes en WhatsApp e Instagram. Implementa un **motor de decisión avanzado** que analiza intenciones, una **arquitectura de memoria en 3 niveles** y un **framework de tool calling** para integrar acciones externas.

## ✨ Características Principales

### 🧠 Motor de Decisión Inteligente
- **Clasificación automática de intenciones**: compra, información, soporte, quejas, indecisión
- **Contexto dinámico**: evalúa información disponible y necesidades de escalación
- **Confianza calculada**: mide certeza de la decisión en tiempo real

### 💾 Sistema de Memoria Multinivel
- **Memoria Corta**: historial reciente de conversaciones
- **Memoria Persistente**: preferencias, historial de compras, tickets de soporte
- **Memoria Inteligente**: inferencias sobre comportamiento, LTV, riesgo de churn, lealtad

### 🔧 Tool Calling Framework
- Integración con n8n y APIs externas
- Herramientas predefinidas:
  - `guardar_memoria_usuario`: persistir datos
  - `crear_registro`: órdenes, leads, tickets
  - `escalar_humano`: derivar a agente humano
  - `obtener_productos`: consultar catálogo
  - `crear_pedido`: procesar compras

### 📱 Conectores Nativos
- **WhatsApp**: mensajes de texto, botones interactivos
- **Instagram**: Direct Messages, indicadores de escritura

### 🏢 Multitenant
- Aislamiento completo de datos por tenant
- Políticas y tonos configurables por empresa
- Scaling horizontal listo

## 📋 Requisitos Previos

- Node.js 18+
- npm o yarn
- Supabase (base de datos)
- Credenciales de:
  - WhatsApp Business API
  - Instagram Graph API
  - OpenAI (opcional para LLM)

## 🛠️ Instalación

```bash
# Clonar repositorio
git clone <repo-url>
cd ChatBot Multi-Tenant

# Instalar dependencias
npm install

# Configurar variables de entorno
cp .env.example .env
# Editar .env con tus credenciales

# Compilar TypeScript
npm run build

# Iniciar servidor
npm start
```

## 🎯 Uso

### 1. Configurar Tenant

```bash
# Agregar tenant a base de datos
INSERT INTO tenants (
  id, name, business_description, services, 
  policies, tone, goal
) VALUES (
  'tenant-123',
  'Mi Empresa',
  'Vendemos productos electrónicos',
  '["venta", "soporte", "información"]',
  '{}',
  'profesional_amigable',
  'aumentar_ventas'
);
```

### 2. Configurar Webhooks

#### WhatsApp
```
POST https://yourdomain.com/webhook/whatsapp
GET https://yourdomain.com/webhook/whatsapp (para verificación)
```

#### Instagram
```
POST https://yourdomain.com/webhook/instagram
GET https://yourdomain.com/webhook/instagram (para verificación)
```

### 3. Recibir Mensajes

El sistema automáticamente:
1. Recibe mensajes en webhook
2. Analiza la intención
3. Consulta memoria del usuario
4. Ejecuta tool calls necesarios
5. Genera respuesta personalizada
6. Envía por el mismo canal

## 🏗️ Arquitectura

```
src/
├── api/                    # Endpoints HTTP
│   ├── whatsapp.ts        # Webhooks de WhatsApp
│   └── instagram.ts       # Webhooks de Instagram
├── channels/              # Integradores de canales
│   ├── whatsapp.ts
│   └── instagram.ts
├── engine/                # Lógica central
│   ├── decision.ts        # Motor de decisión
│   └── response.ts        # Generador de respuestas
├── memory/                # Sistema de memoria
│   └── manager.ts
├── tools/                 # Tool calling
│   └── caller.ts
├── types/                 # Definiciones TypeScript
├── config/                # Configuración
├── utils/                 # Utilidades
└── index.ts              # Aplicación principal
```

## 📊 Flujo de Procesamiento

```
Mensaje → Parser de Canal → User/Tenant/Conversación
         ↓
      Memoria de Usuario
         ↓
   Motor de Decisión (Intención → Objetivo)
         ↓
  Evaluación de Contexto (Info, Escalación, Guardar)
         ↓
    Ejecutar Tool Calls
         ↓
   Generar Respuesta (Adaptada a Tenant)
         ↓
    Enviar por Canal
         ↓
   Actualizar Memoria
```

## 🗄️ Esquema de Base de Datos

### Tablas Requeridas

```sql
-- Tenants
CREATE TABLE tenants (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL,
  business_description TEXT,
  services TEXT[],
  policies JSONB,
  tone TEXT,
  goal TEXT,
  created_at TIMESTAMP,
  updated_at TIMESTAMP
);

-- Users
CREATE TABLE users (
  id UUID PRIMARY KEY,
  tenant_id UUID REFERENCES tenants(id),
  name TEXT,
  phone TEXT,
  email TEXT,
  channel TEXT,
  channel_user_id TEXT,
  created_at TIMESTAMP,
  last_interaction TIMESTAMP
);

-- User Memory
CREATE TABLE user_memory (
  user_id UUID PRIMARY KEY REFERENCES users(id),
  short_term JSONB,
  persistent JSONB,
  intelligent JSONB,
  updated_at TIMESTAMP
);

-- Conversations
CREATE TABLE conversations (
  id UUID PRIMARY KEY,
  tenant_id UUID REFERENCES tenants(id),
  user_id UUID REFERENCES users(id),
  channel TEXT,
  messages JSONB,
  status TEXT,
  context JSONB,
  created_at TIMESTAMP,
  updated_at TIMESTAMP
);

-- Orders
CREATE TABLE orders (
  id UUID PRIMARY KEY,
  tenant_id UUID REFERENCES tenants(id),
  user_id UUID REFERENCES users(id),
  items JSONB,
  total DECIMAL,
  status TEXT,
  created_at TIMESTAMP,
  updated_at TIMESTAMP
);

-- Support Tickets
CREATE TABLE support_tickets (
  id UUID PRIMARY KEY,
  tenant_id UUID REFERENCES tenants(id),
  user_id UUID REFERENCES users(id),
  issue TEXT,
  status TEXT,
  resolution TEXT,
  notes TEXT,
  created_at TIMESTAMP,
  updated_at TIMESTAMP
);

-- Leads
CREATE TABLE leads (
  id UUID PRIMARY KEY,
  tenant_id UUID REFERENCES tenants(id),
  user_id UUID REFERENCES users(id),
  data JSONB,
  status TEXT,
  created_at TIMESTAMP,
  updated_at TIMESTAMP
);

-- Tool Executions (audit)
CREATE TABLE tool_executions (
  id UUID PRIMARY KEY,
  action TEXT,
  payload JSONB,
  status TEXT,
  result JSONB,
  executed_at TIMESTAMP
);

-- Escalations
CREATE TABLE escalations (
  id UUID PRIMARY KEY,
  conversation_id UUID REFERENCES conversations(id),
  reason TEXT,
  priority TEXT,
  status TEXT,
  created_at TIMESTAMP
);
```

## 🔌 Integraciones Disponibles

### Tool Actions

| Acción | Descripción | Payload |
|--------|-------------|---------|
| `guardar_memoria_usuario` | Guardar datos en Supabase | `{user_id, data}` |
| `obtener_memoria_usuario` | Recuperar memoria | `{user_id}` |
| `crear_registro` | Crear orden/lead/ticket | `{type, tenant_id, user_id, data}` |
| `escalar_humano` | Derivar a agente | `{conversation_id, reason, priority}` |
| `obtener_productos` | Consultar catálogo | `{tenant_id, category, limit}` |
| `crear_pedido` | Procesar compra | `{user_id, tenant_id, items, total}` |
| `actualizar_ticket_soporte` | Actualizar ticket | `{ticket_id, status, resolution, notes}` |

## 🚀 Deployment

### Docker

```dockerfile
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY . .
RUN npm run build

EXPOSE 3000

CMD ["npm", "start"]
```

### Variables de Entorno (Producción)

```bash
NODE_ENV=production
PORT=3000
SUPABASE_URL=https://xxxxx.supabase.co
SUPABASE_SERVICE_KEY=xxxxx
WHATSAPP_API_TOKEN=xxxxx
WHATSAPP_PHONE_NUMBER_ID=xxxxx
INSTAGRAM_API_TOKEN=xxxxx
DEFAULT_TENANT_ID=tenant-id
N8N_WEBHOOK_URL=https://n8n.example.com/webhook
```

## 📈 Monitoreo

### Health Check
```bash
GET /health
→ {status, supabase_connection, environment}
```

### Status
```bash
GET /api/status
→ {service, version, status}
```

### Logs
- Error: `error.log`
- Combined: `combined.log`
- Console (development)

## 🧪 Testing

```bash
# Verificar compilación
npm run typecheck

# Lint
npm run lint

# Tests (configurar)
npm test
```

## 📚 Ejemplos

### Ejemplo de Mensaje de Compra

```
Usuario: "Quiero comprar un smartphone, pero no sé cuál"
         ↓
Intent: purchase → indecision
Objetivo: close_sale, recommend_product
         ↓
Sistema obtiene:
- Categorías preferidas del usuario
- Historial de compras
- Presupuesto aproximado
         ↓
Respuesta personalizada con 3 opciones
```

### Ejemplo de Escalación

```
Usuario: "Llevo 3 días esperando mi pedido y no llegó!!!"
         ↓
Intent: complaint
Confianza: baja + múltiples signos de insatisfacción
         ↓
→ escalate_humano
→ Enviar a agente especializado
```

## 🔐 Seguridad

- ✅ Validación de webhooks
- ✅ Tokens de verificación
- ✅ Aislamiento de datos por tenant
- ✅ Logging de auditoría de tool calls
- ✅ Rate limiting (implementar con Express middleware)
- ✅ CORS configurado

## 📝 Notas Importantes

1. **Primero Supabase**: Asegúrate de crear las tablas antes de iniciar
2. **Credenciales**: Valida que todos los tokens sean correctos
3. **Webhooks**: Registra correctamente en Meta Business
4. **Memory**: El sistema requiere la tabla `user_memory` con los campos correctos
5. **n8n**: Opcional pero recomendado para workflows complejos

## 🤝 Contribuir

1. Fork el proyecto
2. Crea una rama feature (`git checkout -b feature/AmazingFeature`)
3. Commit tus cambios (`git commit -m 'Add AmazingFeature'`)
4. Push a la rama (`git push origin feature/AmazingFeature`)
5. Abre un Pull Request

## 📞 Soporte

Para reportar bugs o sugerencias: [crear un issue](https://github.com/)

## 📄 Licencia

MIT © 2024

---

**Estado**: ✅ Production-Ready  
**Última actualización**: Mayo 2024  
**Versión**: 1.0.0
