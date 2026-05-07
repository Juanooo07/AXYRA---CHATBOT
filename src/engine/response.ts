/**
 * Response engine - Orchestrates decision making, memory, and tool calling
 */

import {
  Tenant,
  User,
  Conversation,
  Message,
  ChatbotResponse,
  ToolCall,
  UserMemory,
} from '../types';
import { DecisionEngine } from './decision';
import { MemoryManager } from '../memory/manager';
import { ToolCaller } from '../tools/caller';
import axios from 'axios';
import { config } from '../config';
import logger from '../utils/logger';

export class ResponseEngine {
  /**
   * Process incoming message and generate response
   */
  static async processMessage(
    userMessage: string,
    user: User,
    tenant: Tenant,
    conversation: Conversation,
    userMemory: UserMemory
  ): Promise<ChatbotResponse> {
    logger.info(`Processing message for user ${user.id}`, {
      tenant: tenant.id,
      message: userMessage.substring(0, 100),
    });

    try {
      // Step 1: Analyze intent
      const intent = DecisionEngine.classifyIntent(userMessage);
      logger.info(`Intent classified: ${intent}`);

      // Step 2: Build decision context
      const decisionContext = DecisionEngine.buildDecisionContext(
        userMessage,
        userMemory,
        conversation.messages,
        tenant
      );
      logger.info(`Decision context built`, decisionContext);

      // Step 3: Update short-term memory
      const updatedMemory = MemoryManager.updateShortTermMemory(
        userMemory,
        conversation.messages,
        intent
      );

      // Step 4: Determine actions to take
      const toolCalls: ToolCall[] = [];

      // Save memory if needed
      if (decisionContext.shouldSaveMemory) {
        toolCalls.push(this.createSaveMemoryToolCall(user.id, userMessage));
      }

      // Check if escalation needed
      if (DecisionEngine.shouldEscalateToHuman(decisionContext, intent)) {
        toolCalls.push(this.createEscalationToolCall(conversation.id, userMessage));
      }

      // Handle purchase intent
      if (intent === 'purchase' && decisionContext.hasEnoughInfo) {
        // Get products to recommend
        const productsToolCall = this.createGetProductsToolCall(tenant.id);
        toolCalls.push(productsToolCall);
      }

      // Step 5: Execute tool calls
      const toolResults: Record<string, any> = {};
      for (const toolCall of toolCalls) {
        try {
          const result = await ToolCaller.executeToolCall(toolCall);
          toolResults[toolCall.action] = result;
        } catch (error) {
          logger.error(`Tool call failed: ${toolCall.action}`, error);
          toolResults[toolCall.action] = { error: String(error) };
        }
      }

      // Step 6: Generate response based on decision context
      const response = await this.generateResponse(
        intent,
        decisionContext,
        tenant,
        userMemory,
        toolResults
      );

      // Step 7: Save updated memory
      if (decisionContext.shouldSaveMemory) {
        await MemoryManager.saveUserMemory(user.id, updatedMemory);
      }

      return response;
    } catch (error) {
      logger.error('Error processing message:', error);
      return {
        message: `Disculpa, ocurrió un error procesando tu mensaje. Por favor intenta de nuevo.`,
        toolCalls: [],
      };
    }
  }

  /**
   * Generate appropriate response based on intent and context
   */
  private static async generateResponse(
    intent: string,
    decisionContext: any,
    tenant: Tenant,
    userMemory: UserMemory,
    toolResults: Record<string, any>
  ): Promise<ChatbotResponse> {
    // Build prompt for OpenAI
    const prompt = this.buildOpenAIPrompt(intent, decisionContext, tenant, userMemory, toolResults);

    try {
      const aiResponse = await this.callOpenAI(prompt);
      let message = aiResponse;

      // Adapt tone based on tenant settings
      message = this.adaptTone(message, tenant.tone);

      return {
        message,
        toolCalls: [],
        metadata: {
          intent,
          confidence: decisionContext.confidence,
        },
      };
    } catch (error) {
      logger.error('OpenAI call failed, using fallback', error);
      return {
        message: this.generateFallbackResponse(intent, tenant),
        toolCalls: [],
        metadata: {
          intent,
          fallback: true,
        },
      };
    }
  }

  /**
   * Generate response for purchase intent
   */
  private static generatePurchaseResponse(
    tenant: Tenant,
    toolResults: Record<string, any>,
    memory: UserMemory
  ): string {
    const products = toolResults['obtener_productos'] || [];

    if (products.length === 0) {
      return `Lo sentimos, no tenemos productos disponibles en este momento. ¿Hay algo más en lo que podamos ayudarte?`;
    }

    let response = `¡Excelente! Tenemos varias opciones para ti:\n\n`;

    // Show max 3 products
    products.slice(0, 3).forEach((product: any, index: number) => {
      response += `${index + 1}. **${product.name}** - $${product.price}\n`;
      if (product.description) response += `   ${product.description}\n`;
    });

    response += `\n¿Te interesa alguno de estos productos? Puedo ayudarte a completar tu compra.`;

    return response;
  }

  /**
   * Generate response for information intent
   */
  private static generateInformationResponse(tenant: Tenant, memory: UserMemory): string {
    return `¡Con gusto! Soy un asistente especializado de ${tenant.name}.\n\n${tenant.businessDescription}\n\nOferemos: ${tenant.services.join(', ')}\n\n¿Hay algo específico que te gustaría saber?`;
  }

  /**
   * Generate response for support intent
   */
  private static generateSupportResponse(tenant: Tenant, memory: UserMemory): string {
    return `Lamento escuchar que tienes un problema. Estoy aquí para ayudarte.\n\nPuedo:\n• Diagnosticar el problema\n• Proporcionar soluciones\n• Escalar a un agente humano si es necesario\n\n¿Cuál es el problema que experimentas?`;
  }

  /**
   * Generate response for complaint
   */
  private static generateComplaintResponse(tenant: Tenant, memory: UserMemory): string {
    return `Entiendo tu frustración y lamento mucho la situación. Tu satisfacción es nuestra prioridad.\n\nVoy a asegurarme de que esto se resuelva correctamente. Déjame escalarte con un agente especializado que pueda ayudarte mejor.`;
  }

  /**
   * Generate response for indecision
   */
  private static generateIndecisionResponse(tenant: Tenant, memory: UserMemory): string {
    const preferences = memory.persistent?.preferences || {};
    const preferredCategories = memory.intelligent?.preferredProductCategories || [];

    let response = `¡Entiendo que no estés seguro! Te puedo ayudar a decidir.\n\n`;

    if (preferredCategories.length > 0) {
      response += `Basándome en tus preferencias anteriores, te recomendaría productos de la categoría: ${preferredCategories.join(', ')}\n\n`;
    }

    response += `Cuéntame:\n• ¿Qué buscas específicamente?\n• ¿Cuál es tu presupuesto?\n• ¿Tienes alguna preferencia?\n\nCon esa información podré recomendarte la mejor opción.`;

    return response;
  }

  /**
   * Generate default response
   */
  private static generateDefaultResponse(tenant: Tenant): string {
    return `Hola, bienvenido a ${tenant.name}. ¿En qué puedo ayudarte hoy?`;
  }

  /**
   * Adapt response tone based on tenant settings
   */
  private static adaptTone(message: string, tone: string): string {
    // This would implement tone adaptation logic
    // For now, just return the message as-is
    return message;
  }

  /**
   * Create save memory tool call
   */
  private static createSaveMemoryToolCall(userId: string, message: string): ToolCall {
    return {
      action: 'guardar_memoria_usuario',
      payload: {
        user_id: userId,
        data: `User mentioned: ${message.substring(0, 100)}`,
      },
      timestamp: new Date(),
      status: 'pending',
    };
  }

  /**
   * Create escalation tool call
   */
  private static createEscalationToolCall(conversationId: string, reason: string): ToolCall {
    return {
      action: 'escalar_humano',
      payload: {
        conversation_id: conversationId,
        reason: reason,
        priority: 'medium',
      },
      timestamp: new Date(),
      status: 'pending',
    };
  }

  /**
   * Create get products tool call
   */
  private static createGetProductsToolCall(tenantId: string): ToolCall {
    return {
      action: 'obtener_productos',
      payload: {
        tenant_id: tenantId,
        limit: 3,
      },
      timestamp: new Date(),
      status: 'pending',
    };
  }

  /**
   * Build prompt for OpenAI
   */
  private static buildOpenAIPrompt(
    intent: string,
    decisionContext: any,
    tenant: Tenant,
    userMemory: UserMemory,
    toolResults: Record<string, any>
  ): string {
    const systemPrompt = `Eres un asistente de ventas experto para ${tenant.name}. 
Descripción: ${tenant.businessDescription}
Servicios: ${tenant.services.join(', ')}
Historial del usuario: ${JSON.stringify(userMemory)}
Resultados de herramientas: ${JSON.stringify(toolResults)}
Intención detectada: ${intent}
Contexto: ${JSON.stringify(decisionContext)}

Responde de manera amigable, enfocada en ventas, y guía al usuario hacia una compra. Mantén respuestas concisas.`;

    return systemPrompt;
  }

  /**
   * Call OpenAI API
   */
  private static async callOpenAI(prompt: string): Promise<string> {
    const response = await axios.post(
      'https://api.openai.com/v1/chat/completions',
      {
        model: config.ai.model,
        messages: [
          { role: 'system', content: prompt },
          { role: 'user', content: 'Genera una respuesta apropiada.' }
        ],
        max_tokens: 500,
      },
      {
        headers: {
          'Authorization': `Bearer ${config.ai.openaiKey}`,
          'Content-Type': 'application/json',
        },
      }
    );

    return response.data.choices[0].message.content.trim();
  }

  /**
   * Generate fallback response
   */
  private static generateFallbackResponse(intent: string, tenant: Tenant): string {
    switch (intent) {
      case 'purchase':
        return `¡Hola! Estoy aquí para ayudarte con tus compras en ${tenant.name}. ¿Qué producto te interesa?`;
      case 'information':
        return `Soy el asistente de ${tenant.name}. ¿En qué puedo ayudarte hoy?`;
      default:
        return `Gracias por contactarnos. ¿Cómo podemos asistirte?`;
    }
  }
}

export default ResponseEngine;
