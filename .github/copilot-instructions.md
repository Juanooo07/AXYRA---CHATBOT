<!-- Copilot Instructions for ChatBot Multi-Tenant Project -->

# ChatBot Multitenant AI System

This is a production-grade multitenant AI chatbot system for WhatsApp and Instagram with:

- **Intelligent Decision Engine**: Classifies user intent and determines optimal actions
- **3-Level Memory System**: Short-term, persistent, and intelligent inference
- **Tool Calling Framework**: Execute external actions via APIs/n8n
- **Native Integrations**: WhatsApp and Instagram channels
- **Multi-tenant Architecture**: Complete data isolation per company

## Project Structure

```
src/
├── api/              # HTTP endpoints (webhooks)
├── channels/         # WhatsApp & Instagram integrations
├── engine/           # Decision engine & response generator
├── memory/           # Memory management system
├── tools/            # Tool calling framework
├── types/            # TypeScript definitions
├── config/           # Configuration & environment
├── utils/            # Logger, Supabase client
└── index.ts         # Main Express application
```

## Key Components

### Decision Engine (`src/engine/decision.ts`)
- Intent classification: purchase, information, support, complaint, indecision
- Objective determination
- Context evaluation
- Confidence scoring

### Memory Manager (`src/memory/manager.ts`)
- Short-term: recent conversation context
- Persistent: preferences, purchase history, support tickets
- Intelligent: behavioral patterns, churn risk, loyalty score

### Tool Caller (`src/tools/caller.ts`)
Actions: save_memory, get_memory, create_record, escalate_human, get_products, create_order, update_ticket

### Response Engine (`src/engine/response.ts`)
Orchestrates decision + memory + tools → personalized response

## Development Commands

```bash
npm install      # Install dependencies
npm run build    # Compile TypeScript
npm run dev      # Start development server
npm run typecheck # Type validation
npm run lint     # Lint code
npm test         # Run tests
```

## Environment Setup

1. Copy `.env.example` to `.env`
2. Fill in Supabase credentials
3. Add WhatsApp API credentials
4. Add Instagram API credentials
5. Create database tables (see README.md)

## API Endpoints

- `GET /health` - Health check
- `GET /api/status` - Service status
- `GET/POST /webhook/whatsapp` - WhatsApp webhook
- `GET/POST /webhook/instagram` - Instagram webhook

## Database Requirements

Required Supabase tables:
- tenants
- users
- user_memory
- conversations
- orders
- support_tickets
- leads
- tool_executions
- escalations

## Deployment

- Docker ready (`Dockerfile` can be added)
- Environment-based configuration
- Graceful shutdown handling
- Health checks included

## Current Status

✅ Complete project structure
✅ All core systems implemented
✅ TypeScript strict mode
✅ Production-ready architecture
✅ Documentation complete

Ready for:
- Database setup
- Environment configuration
- Testing with real webhooks
- Deployment to production
