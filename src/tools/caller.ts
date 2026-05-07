/**
 * Tool calling system - Execute external actions via APIs/n8n
 */

import axios from 'axios';
import { ToolCall, ToolAction } from '../types';
import { supabase } from '../utils/supabase';
import logger from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';

export class ToolCaller {
  private static n8nWebhook = process.env.N8N_WEBHOOK_URL || 'http://localhost:5679/webhook';

  /**
   * Execute a tool action
   */
  static async executeToolCall(toolCall: ToolCall): Promise<any> {
    logger.info(`Executing tool call: ${toolCall.action}`, toolCall.payload);

    try {
      const result = await this.executeAction(toolCall.action, toolCall.payload);

      // Log successful execution
      await this.logToolExecution(toolCall, 'success', result);

      return result;
    } catch (error) {
      logger.error(`Tool call failed: ${toolCall.action}`, error);
      await this.logToolExecution(toolCall, 'failed', error);
      throw error;
    }
  }

  /**
   * Route to specific tool implementation
   */
  private static async executeAction(action: ToolAction, payload: Record<string, unknown>): Promise<any> {
    switch (action) {
      case 'guardar_memoria_usuario':
        return this.saveUserMemory(payload);

      case 'obtener_memoria_usuario':
        return this.getUserMemory(payload);

      case 'crear_registro':
        return this.createRecord(payload);

      case 'escalar_humano':
        return this.escalateToHuman(payload);

      case 'obtener_productos':
        return this.getProducts(payload);

      case 'crear_pedido':
        return this.createOrder(payload);

      case 'actualizar_ticket_soporte':
        return this.updateSupportTicket(payload);

      default:
        throw new Error(`Unknown tool action: ${action}`);
    }
  }

  /**
   * Save user memory to database
   */
  private static async saveUserMemory(payload: Record<string, unknown>): Promise<void> {
    const { user_id, data } = payload as { user_id: string; data: string };

    const { error } = await supabase
      .from('user_memory')
      .update({ notes: data, updated_at: new Date().toISOString() })
      .eq('user_id', user_id);

    if (error) throw error;

    logger.info(`Memory saved for user ${user_id}`);
  }

  /**
   * Get user memory from database
   */
  private static async getUserMemory(payload: Record<string, unknown>): Promise<any> {
    const { user_id } = payload as { user_id: string };

    const { data, error } = await supabase
      .from('user_memory')
      .select('*')
      .eq('user_id', user_id)
      .single();

    if (error && error.code !== 'PGRST116') throw error;

    return data || null;
  }

  /**
   * Create a new record (order, lead, or support ticket)
   */
  private static async createRecord(payload: Record<string, unknown>): Promise<any> {
    const { type, tenant_id, user_id, data } = payload as {
      type: 'pedido' | 'lead' | 'soporte';
      tenant_id: string;
      user_id: string;
      data: Record<string, unknown>;
    };


    let tableName = '';
    switch (type) {
      case 'pedido':
        tableName = 'orders';
        break;
      case 'lead':
        tableName = 'leads';
        break;
      case 'soporte':
        tableName = 'support_tickets';
        break;
    }

    const record = {
      id: uuidv4(),
      tenant_id,
      user_id,
      type,
      data,
      status: 'created',
      created_at: new Date().toISOString(),
    };

    const { error } = await supabase.from(tableName).insert([record]);

    if (error) throw error;

    logger.info(`Record created: ${type} for user ${user_id}`);
    return record;
  }

  /**
   * Escalate conversation to human agent
   */
  private static async escalateToHuman(payload: Record<string, unknown>): Promise<any> {
    const { conversation_id, reason, priority = 'medium' } = payload as {
      conversation_id: string;
      reason: string;
      priority?: 'low' | 'medium' | 'high';
    };


    // Send to n8n webhook for escalation
    try {
      const response = await axios.post(`${this.n8nWebhook}/escalate`, {
        conversation_id,
        reason,
        priority,
        timestamp: new Date().toISOString(),
      });

      logger.info(`Escalated conversation ${conversation_id} to human agent`);
      return response.data;
    } catch (error) {
      logger.warn(`Failed to escalate via webhook, saving to database`, error);

      // Fallback to database
      const { error: dbError } = await supabase
        .from('escalations')
        .insert([
          {
            conversation_id,
            reason,
            priority,
            status: 'pending',
            created_at: new Date().toISOString(),
          },
        ]);

      if (dbError) throw dbError;
    }
  }

  /**
   * Get available products (mock - replace with actual API)
   */
  private static async getProducts(payload: Record<string, unknown>): Promise<any[]> {
    const { tenant_id, category, limit = 10 } = payload as {
      tenant_id: string;
      category?: string;
      limit?: number;
    };


    let query = supabase.from('products').select('*').eq('tenant_id', tenant_id);

    if (category) {
      query = query.eq('category', category);
    }

    const { data, error } = await query.limit(limit);

    if (error) throw error;

    return data || [];
  }

  /**
   * Create an order
   */
  private static async createOrder(payload: Record<string, unknown>): Promise<any> {
    const { user_id, tenant_id, items, total } = payload as {
      user_id: string;
      tenant_id: string;
      items: Array<{ product_id: string; quantity: number; price: number }>;
      total: number;
    };


    const order = {
      id: uuidv4(),
      tenant_id,
      user_id,
      items,
      total,
      status: 'pending',
      created_at: new Date().toISOString(),
    };

    const { error } = await supabase.from('orders').insert([order]);

    if (error) throw error;

    logger.info(`Order created: ${order.id} for user ${user_id}`);
    return order;
  }

  /**
   * Update support ticket
   */
  private static async updateSupportTicket(payload: Record<string, unknown>): Promise<any> {
    const { ticket_id, status, resolution, notes } = payload as {
      ticket_id: string;
      status?: string;
      resolution?: string;
      notes?: string;
    };


    const updates: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };

    if (status) updates.status = status;
    if (resolution) updates.resolution = resolution;
    if (notes) updates.notes = notes;

    const { error } = await supabase.from('support_tickets').update(updates).eq('id', ticket_id);

    if (error) throw error;

    logger.info(`Support ticket ${ticket_id} updated`);
    return { ticket_id, ...updates };
  }

  /**
   * Log tool execution for audit trail
   */
  private static async logToolExecution(
    toolCall: ToolCall,
    status: 'success' | 'failed',
    result: any
  ): Promise<void> {
    try {
      await supabase.from('tool_executions').insert([
        {
          id: uuidv4(),
          action: toolCall.action,
          payload: toolCall.payload,
          status,
          result: status === 'failed' ? { error: String(result) } : result,
          executed_at: new Date().toISOString(),
        },
      ]);
    } catch (error) {
      logger.warn('Failed to log tool execution', error);
    }
  }
}

export default ToolCaller;
