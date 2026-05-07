/**
 * WhatsApp channel handler
 */

import axios from 'axios';
import { config } from '../config';
import logger from '../utils/logger';

export class WhatsAppChannel {
  private static API_URL = 'https://graph.facebook.com/v17.0';

  /**
   * Send message via WhatsApp API
   */
  static async sendMessage(
    phoneNumberId: string,
    recipientPhoneNumber: string,
    message: string,
    apiToken: string
  ): Promise<void> {
    try {
      const response = await axios.post(
        `${this.API_URL}/${phoneNumberId}/messages`,
        {
          messaging_product: 'whatsapp',
          to: recipientPhoneNumber,
          type: 'text',
          text: {
            preview_url: false,
            body: message,
          },
        },
        {
          headers: {
            Authorization: `Bearer ${apiToken}`,
            'Content-Type': 'application/json',
          },
        }
      );

      logger.info(`WhatsApp message sent to ${recipientPhoneNumber}`);
      return response.data;
    } catch (error) {
      logger.error('Error sending WhatsApp message:', error);
      throw error;
    }
  }

  /**
   * Send structured message (buttons, quick replies, etc.)
   */
  static async sendStructuredMessage(
    phoneNumberId: string,
    recipientPhoneNumber: string,
    message: string,
    apiToken: string,
    buttons?: Array<{ type: string; reply: { id: string; title: string } }>
  ): Promise<void> {
    try {
      let payload: any = {
        messaging_product: 'whatsapp',
        to: recipientPhoneNumber,
        type: 'text',
        text: {
          preview_url: false,
          body: message,
        },
      };

      if (buttons && buttons.length > 0) {
        payload = {
          messaging_product: 'whatsapp',
          to: recipientPhoneNumber,
          type: 'interactive',
          interactive: {
            type: 'button',
            body: {
              text: message,
            },
            action: {
              buttons: buttons.slice(0, 3), // Max 3 buttons
            },
          },
        };
      }

      const response = await axios.post(
        `${this.API_URL}/${phoneNumberId}/messages`,
        payload,
        {
          headers: {
            Authorization: `Bearer ${apiToken}`,
            'Content-Type': 'application/json',
          },
        }
      );

      logger.info(`Structured WhatsApp message sent to ${recipientPhoneNumber}`);
      return response.data;
    } catch (error) {
      logger.error('Error sending structured WhatsApp message:', error);
      throw error;
    }
  }

  /**
   * Parse incoming WhatsApp webhook message
   */
  static parseWebhookMessage(body: any): {
    phoneNumber: string;
    message: string;
    timestamp: number;
    messageId: string;
  } | null {
    try {
      const changes = body.entry?.[0]?.changes?.[0];
      if (!changes) return null;

      const messages = changes.value?.messages?.[0];
      if (!messages) return null;

      return {
        phoneNumber: messages.from,
        message: messages.text?.body || '',
        timestamp: parseInt(messages.timestamp),
        messageId: messages.id,
      };
    } catch (error) {
      logger.error('Error parsing WhatsApp webhook:', error);
      return null;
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

export default WhatsAppChannel;
