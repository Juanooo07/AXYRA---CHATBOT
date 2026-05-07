# 🚀 Quick Start Guide - ChatBot Multitenant

## Prerequisites
- Node.js 18+
- npm/yarn
- Supabase account
- WhatsApp Business Account
- Instagram Business Account

## Step 1: Clone & Install

```bash
cd ChatBot Multi-Tenant
npm install
```

## Step 2: Database Setup

1. Go to [Supabase Dashboard](https://supabase.com/dashboard)
2. Create a new project
3. Go to SQL Editor
4. Paste content from `database.sql`
5. Run the script
6. Verify tables are created

## Step 3: Environment Configuration

```bash
cp .env.example .env
```

Edit `.env` with your credentials:

```bash
# Supabase
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_KEY=your-service-key

# WhatsApp (from Meta Business Platform)
WHATSAPP_API_TOKEN=your-token
WHATSAPP_PHONE_NUMBER_ID=your-phone-id
WHATSAPP_BUSINESS_ACCOUNT_ID=your-account-id

# Instagram
INSTAGRAM_API_TOKEN=your-token
INSTAGRAM_BUSINESS_ACCOUNT_ID=your-account-id
```

## Step 4: Build Project

```bash
npm run build
```

## Step 5: Start Development Server

```bash
npm run dev
```

Server will start on `http://localhost:3000`

## Step 6: Test Health

```bash
curl http://localhost:3000/health
```

Expected response:
```json
{
  "status": "ok",
  "timestamp": "2024-05-05T10:00:00.000Z",
  "supabase": "connected",
  "environment": "development"
}
```

## Step 7: Configure Webhooks

### WhatsApp Setup

1. Go to Meta Business Platform > WhatsApp
2. Settings > Webhooks
3. Callback URL: `https://yourdomain.com/webhook/whatsapp`
4. Verify Token: `test_token` (or your custom token - update in code)
5. Subscribe to: `messages`, `message_status`

### Instagram Setup

1. Go to Meta Business Platform > Instagram
2. Settings > Webhooks
3. Callback URL: `https://yourdomain.com/webhook/instagram`
4. Verify Token: `test_token` (or your custom token - update in code)
5. Subscribe to: `messages`

## Step 8: Test Locally (Optional - for development)

Use REST client to send test messages to your webhooks:

```bash
# Test WhatsApp
curl -X POST http://localhost:3000/webhook/whatsapp \
  -H "Content-Type: application/json" \
  -d '{
    "entry": [{
      "changes": [{
        "value": {
          "messages": [{
            "from": "5491234567890",
            "id": "msg_123",
            "timestamp": 1234567890,
            "text": {"body": "Hola, quiero comprar un producto"}
          }]
        }
      }]
    }]
  }'
```

## Step 9: Deploy to Production

### Option A: Docker

```bash
docker build -t chatbot-multitenant .
docker run -p 3000:3000 --env-file .env chatbot-multitenant
```

### Option B: Traditional Server

```bash
npm run build
npm start
```

### Option C: Cloud (Heroku, Railway, Render)

1. Push code to GitHub
2. Connect to your platform
3. Set environment variables
4. Deploy

## Project Structure Overview

```
src/
├── api/           → Webhook handlers
├── channels/      → WhatsApp & Instagram integrations
├── engine/        → Decision & response logic
├── memory/        → Memory management
├── tools/         → Tool calling system
├── types/         → TypeScript definitions
├── config/        → Configuration
├── utils/         → Helpers & logger
└── index.ts       → Main server
```

## Key Commands

```bash
npm run dev          # Development with hot reload
npm run build        # Compile TypeScript
npm run typecheck    # Type validation
npm run lint         # Lint code
npm run start        # Production start
npm test             # Run tests
```

## Monitoring

### View Logs
```bash
# Development
tail -f combined.log

# Docker
docker logs container-id
```

### Check Database
```bash
# View conversations
SELECT * FROM conversations ORDER BY created_at DESC LIMIT 10;

# View user memory
SELECT user_id, intelligent FROM user_memory;

# View tool executions
SELECT action, status, executed_at FROM tool_executions ORDER BY executed_at DESC;
```

## Common Issues

### ❌ "Supabase connection failed"
- Verify `SUPABASE_URL` and keys in `.env`
- Check network connectivity
- Verify tables exist in Supabase

### ❌ "Invalid WhatsApp token"
- Get fresh token from Meta Business Platform
- Verify `WHATSAPP_PHONE_NUMBER_ID` is correct

### ❌ "Webhook not receiving messages"
- Verify webhook URL is publicly accessible
- Check webhook configuration in Meta Business
- Verify verification token matches

### ❌ "Port 3000 already in use"
```bash
# Change port in .env
PORT=3001
```

## Next Steps

1. ✅ Database is ready
2. ✅ Webhooks configured
3. ✅ Server running
4. 📍 Send test messages
5. 📍 Monitor in Supabase
6. 📍 Configure n8n for workflows (optional)
7. 📍 Setup monitoring & alerts

## Support & Docs

- 📖 [README.md](README.md) - Full documentation
- 🧪 [API_TESTING.md](API_TESTING.md) - API examples
- 🐳 [Dockerfile](Dockerfile) - Docker configuration
- 📊 [database.sql](database.sql) - Database schema

## Getting Help

1. Check logs: `tail -f combined.log`
2. Enable debug logging: `LOG_LEVEL=debug`
3. Verify environment variables: `npm run dev`
4. Test database: `SELECT count(*) FROM conversations;`
5. Check webhooks in Meta Business Platform

---

**🎉 System is now ready for production use!**

Remember to:
- Set strong environment variable secrets
- Enable HTTPS for webhooks
- Setup monitoring and alerting
- Regular database backups
- Test escalation workflows
