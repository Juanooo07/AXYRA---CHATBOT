/**
 * Main application server
 */

import express from 'express';
import bodyParser from 'body-parser';
import cors from 'cors';
import { config } from './config';
import logger from './utils/logger';
import { testSupabaseConnection } from './utils/supabase';
import authRoutes from './api/auth';
import whatsappRoutes from './api/whatsapp';
import instagramRoutes from './api/instagram';

const app = express();

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Request logging
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.path}`);
  next();
});

// Routes
app.use('/', authRoutes);
app.use('/', whatsappRoutes);
app.use('/', instagramRoutes);

/**
 * Health check endpoint
 */
app.get('/health', async (req, res) => {
  try {
    const supabaseHealthy = await testSupabaseConnection();

    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      supabase: supabaseHealthy ? 'connected' : 'disconnected',
      environment: config.node_env,
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      error: String(error),
    });
  }
});

/**
 * API Status
 */
app.get('/api/status', (req, res) => {
  res.json({
    service: 'ChatBot Multitenant',
    version: '1.0.0',
    status: 'running',
    timestamp: new Date().toISOString(),
  });
});

/**
 * 404 handler
 */
app.use((req, res) => {
  res.status(404).json({
    error: 'Not Found',
    path: req.path,
  });
});

/**
 * Error handler
 */
app.use((error: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  logger.error('Unhandled error:', error);

  res.status(500).json({
    error: 'Internal Server Error',
    message: config.node_env === 'development' ? error.message : 'An error occurred',
  });
});

/**
 * Start server
 */
async function start() {
  try {
    // Test Supabase connection
    const supabaseHealthy = await testSupabaseConnection();
    if (!supabaseHealthy && config.node_env === 'production') {
      throw new Error('Supabase connection failed');
    }

    app.listen(config.port, () => {
      logger.info(`✅ Server running on port ${config.port}`);
      logger.info(`📊 Environment: ${config.node_env}`);
      logger.info(`🔗 API URL: ${config.apiUrl}`);
    });
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  logger.info('Shutting down gracefully...');
  process.exit(0);
});

process.on('SIGTERM', () => {
  logger.info('Server terminated');
  process.exit(0);
});

export default app;

// Start if this is the main module
if (require.main === module) {
  start();
}
