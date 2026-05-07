/**
 * Instagram webhook endpoints
 */

import express, { Router, Request, Response } from 'express';
import { InstagramChannel } from '../channels/instagram';
import { config } from '../config';
import logger from '../utils/logger';
import { supabase } from '../utils/supabase';
import { MemoryManager } from '../memory/manager';
import { ResponseEngine } from '../engine/response';
import { v4 as uuidv4 } from 'uuid';

const router = Router();

/**
 * GET /webhook/instagram
 * Webhook verification endpoint
 */
router.get('/webhook/instagram', (req: Request, res: Response) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  const verifyToken = process.env.INSTAGRAM_VERIFY_TOKEN || 'test_token';

  const result = InstagramChannel.verifyWebhookToken(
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
 * POST /webhook/instagram
 * Receive messages from Instagram
 */
router.post('/webhook/instagram', async (req: Request, res: Response) => {
  res.status(200).send('EVENT_RECEIVED');

  try {
    const body = req.body;

    // Parse incoming message
    const parsedMessage = InstagramChannel.parseWebhookMessage(body);
    if (!parsedMessage) {
      logger.warn('Could not parse Instagram message');
      return;
    }

    logger.info('Received Instagram message:', {
      userId: parsedMessage.userId,
      message: parsedMessage.message,
    });

    // Get or create user
    const user = await getOrCreateUser(parsedMessage.userId, 'instagram');

    // Get user memory
    const userMemory = await MemoryManager.getUserMemory(user.id);

    // Get or create conversation
    const conversation = await getOrCreateConversation(user.id, 'instagram');

    // Add message to conversation
    conversation.messages.push({
      id: parsedMessage.messageId,
      tenantId: user.tenantId,
      userId: user.id,
      conversationId: conversation.id,
      content: parsedMessage.message,
      channel: 'instagram',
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

    const instagramToken = tenantData.instagram_api_token || config.instagram.apiToken;
    const instagramBusinessAccountId = tenantData.instagram_business_account_id || config.instagram.businessAccountId;

    if (!instagramToken || !instagramBusinessAccountId) {
      logger.error('Instagram credentials missing for tenant:', user.tenantId);
      return;
    }

    // Mark as seen
    await InstagramChannel.markAsSeen(instagramBusinessAccountId, parsedMessage.messageId, instagramToken);

    // Send typing indicator
    await InstagramChannel.sendTypingIndicator(instagramBusinessAccountId, parsedMessage.userId, instagramToken);

    // Process message through response engine
    const response = await ResponseEngine.processMessage(
      parsedMessage.message,
      user,
      tenantData,
      conversation,
      userMemory
    );

    // Send response via Instagram
    await InstagramChannel.sendMessage(
      instagramBusinessAccountId,
      parsedMessage.userId,
      response.message,
      instagramToken
    );

    logger.info('Response sent to Instagram user');
  } catch (error) {
    logger.error('Error processing Instagram webhook:', error);
  }
});

/**
 * Helper: Get or create user
 */
async function getOrCreateUser(igUserId: string, channel: 'instagram'): Promise<any> {
  const { data: user, error } = await supabase
    .from('users')
    .select('*')
    .eq('channel_user_id', igUserId)
    .eq('channel', channel)
    .single();

  if (user) return user;

  if (error && error.code !== 'PGRST116') {
    throw error;
  }

  // Create new user
  const tenantId = config.defaultTenantId || process.env.DEFAULT_TENANT_ID;
  if (!tenantId) {
    throw new Error('DEFAULT_TENANT_ID must be configured for new Instagram users');
  }

  const newUser = {
    id: uuidv4(),
    tenant_id: tenantId,
    name: `Instagram User ${igUserId}`,
    channel: channel,
    channel_user_id: igUserId,
    created_at: new Date().toISOString(),
    last_interaction: new Date().toISOString(),
  };

  const { data } = await supabase.from('users').insert([newUser]).select().single();

  return data;
}

/**
 * Helper: Get or create conversation
 */
async function getOrCreateConversation(userId: string, channel: 'instagram'): Promise<any> {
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
