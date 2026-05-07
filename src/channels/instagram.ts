/**
 * Instagram Direct Messages channel handler
 */

import axios from 'axios';
import { config } from '../config';
import logger from '../utils/logger';

export class InstagramChannel {
  private static API_URL = 'https://graph.facebook.com/v17.0';

  /**
   * Send message via Instagram Direct Messages
   */
  static async sendMessage(
    instagramBusinessAccountId: string,
    recipientIgUserId: string,
    message: string,
    apiToken: string
  ): Promise<void> {
    try {
      const response = await axios.post(
        `${this.API_URL}/${instagramBusinessAccountId}/messages`,
        {
          recipient: {
            id: recipientIgUserId,
          },
          message: {
            text: message,
          },
        },
        {
          headers: {
            Authorization: `Bearer ${apiToken}`,
            'Content-Type': 'application/json',
          },
        }
      );

      logger.info(`Instagram message sent to ${recipientIgUserId}`);
      return response.data;
    } catch (error) {
      logger.error('Error sending Instagram message:', error);
      throw error;
    }
  }

  /**
   * Parse incoming Instagram webhook message
   */
  static parseWebhookMessage(body: any): {
    userId: string;
    message: string;
    timestamp: number;
    messageId: string;
  } | null {
    try {
      const entry = body.entry?.[0];
      if (!entry) return null;

      const messaging = entry.messaging?.[0];
      if (!messaging) return null;

      // Extract message
      const text = messaging.message?.text || '';
      if (!text) return null;

      return {
        userId: messaging.sender.id,
        message: text,
        timestamp: messaging.timestamp,
        messageId: messaging.message.mid,
      };
    } catch (error) {
      logger.error('Error parsing Instagram webhook:', error);
      return null;
    }
  }

  /**
   * Mark message as seen
   */
  static async markAsSeen(
    instagramBusinessAccountId: string,
    messageId: string,
    apiToken: string
  ): Promise<void> {
    try {
      await axios.post(
        `${this.API_URL}/${instagramBusinessAccountId}/messages`,
        {
          recipient: {
            id: messageId,
          },
          sender_action: 'mark_seen',
        },
        {
          headers: {
            Authorization: `Bearer ${apiToken}`,
            'Content-Type': 'application/json',
          },
        }
      );

      logger.info(`Message ${messageId} marked as seen`);
    } catch (error) {
      logger.error('Error marking message as seen:', error);
    }
  }

  /**
   * Send typing indicator
   */
  static async sendTypingIndicator(
    instagramBusinessAccountId: string,
    recipientId: string,
    apiToken: string
  ): Promise<void> {
    try {
      await axios.post(
        `${this.API_URL}/${instagramBusinessAccountId}/messages`,
        {
          recipient: {
            id: recipientId,
          },
          sender_action: 'typing_on',
        },
        {
          headers: {
            Authorization: `Bearer ${apiToken}`,
            'Content-Type': 'application/json',
          },
        }
      );

      logger.info(`Typing indicator sent to ${recipientId}`);
    } catch (error) {
      logger.error('Error sending typing indicator:', error);
    }
  }

  /**
   * Verify webhook token
   */
  static verifyWebhookToken(
    mode: string,
    token: string,
    challenge: string,
    verifyToken: string
  ): string | null {
    if (mode === 'subscribe' && token === verifyToken) {
      return challenge;
    }
    return null;
  }
}

export default InstagramChannel;
