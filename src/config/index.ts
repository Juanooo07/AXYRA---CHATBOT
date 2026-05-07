/**
 * Configuration management
 */

import dotenv from 'dotenv';

dotenv.config();

export const config = {
  node_env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '3000', 10),
  apiUrl: process.env.API_URL || 'http://localhost:3000',

  supabase: {
    url: process.env.SUPABASE_URL || '',
    anonKey: process.env.SUPABASE_ANON_KEY || '',
    serviceKey: process.env.SUPABASE_SERVICE_KEY || '',
  },

  defaultTenantId: process.env.DEFAULT_TENANT_ID || '',

  whatsapp: {
    apiToken: process.env.WHATSAPP_API_TOKEN || '',
    phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID || '',
    businessAccountId: process.env.WHATSAPP_BUSINESS_ACCOUNT_ID || '',
  },

  instagram: {
    apiToken: process.env.INSTAGRAM_API_TOKEN || '',
    businessAccountId: process.env.INSTAGRAM_BUSINESS_ACCOUNT_ID || '',
  },

  auth: {
    jwtSecret: process.env.JWT_SECRET || 'change_this_secret',
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
  },

  ai: {
    openaiKey: process.env.OPENAI_API_KEY || '',
    model: process.env.LLM_MODEL || 'gpt-4',
  },

  logging: {
    level: process.env.LOG_LEVEL || 'info',
  },
};

// Validate required env variables
const requiredVars = [
  'SUPABASE_URL',
  'SUPABASE_ANON_KEY',
  'SUPABASE_SERVICE_KEY',
];

for (const varName of requiredVars) {
  if (!process.env[varName] && config.node_env === 'production') {
    throw new Error(`Missing required environment variable: ${varName}`);
  }
}
