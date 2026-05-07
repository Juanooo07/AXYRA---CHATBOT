/**
 * WhatsApp webhook endpoints
 */

import express, { Router, Request, Response } from 'express';
import { WhatsAppChannel } from '../channels/whatsapp';
import { config } from '../config';
import logger from '../utils/logger';
import { supabase } from '../utils/supabase';
import { MemoryManager } from '../memory/manager';
import { ResponseEngine } from '../engine/response';
import { v4 as uuidv4 } from 'uuid';

const router = Router();

/**
 * GET /webhook/whatsapp
 * Webhook verification endpoint
 */
router.get('/webhook/whatsapp', (req: Request, res: Response) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN || 'test_token';

  const result = WhatsAppChannel.verifyWebhookToken(
    mode as string,
    token as string,
    challenge as string,
    verifyToken
  );

  if (result) {
    res.status(200).send(result);
  } else {
    res.status(403).send('Forbidden');
  }
});

/**
 * POST /webhook/whatsapp
 * Receive messages from WhatsApp
 */
router.post('/webhook/whatsapp', async (req: Request, res: Response) => {
  res.status(200).send('EVENT_RECEIVED');

  try {
    const body = req.body;

    // Parse incoming message
    const parsedMessage = WhatsAppChannel.parseWebhookMessage(body);
    if (!parsedMessage) {
      logger.warn('Could not parse WhatsApp message');
      return;
    }

    logger.info('Received WhatsApp message:', {
      phone: parsedMessage.phoneNumber,
      message: parsedMessage.message,
    });

    // Get or create user
    const user = await getOrCreateUser(
      parsedMessage.phoneNumber,
      'whatsapp'
    );

    // Get user memory
    const userMemory = await MemoryManager.getUserMemory(user.id);

    // Get or create conversation
    const conversation = await getOrCreateConversation(
      user.id,
      'whatsapp'
    );

    // Add message to conversation
    conversation.messages.push({
      id: parsedMessage.messageId,
      tenantId: user.tenantId,
      userId: user.id,
      conversationId: conversation.id,
      content: parsedMessage.message,
      channel: 'whatsapp',
      direction: 'inbound',
      timestamp: new Date(parsedMessage.timestamp * 1000),
    });

    // Get tenant
    const { data: tenantData } = await supabase
      .from('tenants')
      .select('*')
      .eq('id', user.tenantId)
      .single();

    if (!tenantData) {
      logger.error('Tenant not found:', user.tenantId);
      return;
    }

    const whatsappToken = tenantData.whatsapp_api_token || config.whatsapp.apiToken;
    const whatsappPhoneNumberId = tenantData.whatsapp_phone_number_id || config.whatsapp.phoneNumberId;

    if (!whatsappToken || !whatsappPhoneNumberId) {
      logger.error('WhatsApp credentials missing for tenant:', user.tenantId);
      return;
    }

    // Process message through response engine
    const response = await ResponseEngine.processMessage(
      parsedMessage.message,
      user,
      tenantData,
      conversation,
      userMemory
    );

    // Send response via WhatsApp
    await WhatsAppChannel.sendMessage(
      whatsappPhoneNumberId,
      parsedMessage.phoneNumber,
      response.message,
      whatsappToken
    );

    logger.info('Response sent to WhatsApp user');
  } catch (error) {
    logger.error('Error processing WhatsApp webhook:', error);
  }
});

/**
 * Helper: Get or create user
 */
async function getOrCreateUser(phoneNumber: string, channel: 'whatsapp' | 'instagram'): Promise<any> {
  const { data: user, error } = await supabase
    .from('users')
    .select('*')
    .eq('channel_user_id', phoneNumber)
    .eq('channel', channel)
    .single();

  if (user) return user;

  if (error && error.code !== 'PGRST116') {
    throw error;
  }

  // Create new user
  const tenantId = config.defaultTenantId || process.env.DEFAULT_TENANT_ID;
  if (!tenantId) {
    throw new Error('DEFAULT_TENANT_ID must be configured for new WhatsApp users');
  }

  const newUser = {
    id: uuidv4(),
    tenant_id: tenantId,
    name: `${channel} User`,
    phone: phoneNumber,
    channel: channel,
    channel_user_id: phoneNumber,
    created_at: new Date().toISOString(),
    last_interaction: new Date().toISOString(),
  };

  const { data } = await supabase.from('users').insert([newUser]).select().single();

  return data;
}

/**
 * Helper: Get or create conversation
 */
async function getOrCreateConversation(userId: string, channel: 'whatsapp' | 'instagram'): Promise<any> {
  const { data: conversation, error } = await supabase
    .from('conversations')
    .select('*')
    .eq('user_id', userId)
    .eq('channel', channel)
    .eq('status', 'active')
    .single();

  if (conversation) return conversation;

  if (error && error.code !== 'PGRST116') {
    throw error;
  }

  // Create new conversation
  const newConversation = {
    id: uuidv4(),
    user_id: userId,
    channel: channel,
    status: 'active',
    messages: [],
    context: {},
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  const { data } = await supabase
    .from('conversations')
    .insert([newConversation])
    .select()
    .single();

  return data;
}

export default router;
