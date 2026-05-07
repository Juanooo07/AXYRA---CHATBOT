### ChatBot Multitenant - API Testing Examples

## Health Check
GET http://localhost:3000/health

## API Status
GET http://localhost:3000/api/status

## WhatsApp Webhook Verification
GET http://localhost:3000/webhook/whatsapp?hub.mode=subscribe&hub.verify_token=test_token&hub.challenge=test_challenge

## WhatsApp - Send Test Message
POST http://localhost:3000/webhook/whatsapp
Content-Type: application/json

{
  "entry": [
    {
      "changes": [
        {
          "value": {
            "messages": [
              {
                "from": "5491234567890",
                "id": "msg_123",
                "timestamp": 1234567890,
                "text": {
                  "body": "Hola, quiero comprar un producto"
                }
              }
            ]
          }
        }
      ]
    }
  ]
}

## Instagram Webhook Verification
GET http://localhost:3000/webhook/instagram?hub.mode=subscribe&hub.verify_token=test_token&hub.challenge=test_challenge

## Instagram - Send Test Message
POST http://localhost:3000/webhook/instagram
Content-Type: application/json

{
  "entry": [
    {
      "messaging": [
        {
          "sender": {
            "id": "123456789"
          },
          "message": {
            "mid": "msg_123",
            "text": "Hola, necesito soporte"
          },
          "timestamp": 1234567890
        }
      ]
    }
  ]
}

---

## Supabase Test Data

### Insert Test Tenant
INSERT INTO tenants (id, name, business_description, services, tone, goal)
VALUES (
  'test-tenant-001',
  'Test Store',
  'A test e-commerce store',
  ARRAY['sales', 'support'],
  'friendly',
  'maximize_sales'
);

### Insert Test User
INSERT INTO users (id, tenant_id, name, channel, channel_user_id)
VALUES (
  gen_random_uuid(),
  'test-tenant-001',
  'Test User',
  'whatsapp',
  '5491234567890'
);

### Insert Test Products
INSERT INTO products (tenant_id, name, description, category, price, stock)
VALUES 
  ('test-tenant-001', 'Laptop', 'High-performance laptop', 'electronics', 999.99, 5),
  ('test-tenant-001', 'Mouse', 'Wireless mouse', 'electronics', 29.99, 20),
  ('test-tenant-001', 'Keyboard', 'Mechanical keyboard', 'electronics', 79.99, 10);

---

## Tool Call Examples

### Save User Memory
{
  "action": "guardar_memoria_usuario",
  "payload": {
    "user_id": "user-123",
    "data": "User prefers electronics and has budget of $1000"
  }
}

### Get User Memory
{
  "action": "obtener_memoria_usuario",
  "payload": {
    "user_id": "user-123"
  }
}

### Create Order
{
  "action": "crear_pedido",
  "payload": {
    "user_id": "user-123",
    "tenant_id": "tenant-001",
    "items": [
      {"product_id": "prod-1", "quantity": 1, "price": 999.99}
    ],
    "total": 999.99
  }
}

### Escalate to Human
{
  "action": "escalar_humano",
  "payload": {
    "conversation_id": "conv-123",
    "reason": "Customer is very upset about delayed order",
    "priority": "high"
  }
}

### Get Products
{
  "action": "obtener_productos",
  "payload": {
    "tenant_id": "tenant-001",
    "category": "electronics",
    "limit": 5
  }
}

---

## Expected Responses

### Successful WhatsApp Message Processing
User Message: "Hola, quiero comprar un laptop"
Intent: purchase
Objective: close_sale
Response: "¡Excelente! Tenemos varias opciones para ti:
1. **Laptop Pro** - $999.99
   High-performance laptop with RTX 4080
2. **Laptop Basic** - $599.99
   Ideal for students and everyday use
3. **Laptop Gaming** - $1299.99
   Ultimate gaming performance

¿Te interesa alguno de estos productos?"

### Support Complaint
User Message: "¡¡Llevo 3 días esperando mi pedido!!"
Intent: complaint
Response: "Entiendo tu frustración y lamento mucho la situación. Tu satisfacción es nuestra prioridad.
Voy a asegurarme de que esto se resuelva correctamente. Déjame escalarte con un agente especializado que pueda ayudarte mejor."
Action: escalate_humano

---

## Testing Workflow

1. **Start Server**: `npm run dev`
2. **Setup Database**: Execute `database.sql` in Supabase
3. **Test Health**: GET /health
4. **Send WhatsApp Message**: POST to /webhook/whatsapp
5. **Monitor Logs**: Check console for processing details
6. **Verify Supabase**: Check conversations, user_memory tables
7. **Test Purchase Flow**: Send purchase intent message
8. **Test Support Flow**: Send complaint message
9. **Check Tool Executions**: View tool_executions table for audit trail
