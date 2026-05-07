/**
 * Decision Engine - Core logic for analyzing user intent and determining actions
 */

import { Intent, Objective, DecisionContext, Message, Tenant, User } from '../types';
import logger from '../utils/logger';

export class DecisionEngine {
  /**
   * Classify user intent from message
   */
  static classifyIntent(message: string): Intent {
    const lowerMessage = message.toLowerCase();

    // Purchase-related keywords
    if (
      /comprar|buy|precio|price|cuánto cuesta|cost|pedido|order|quiero|want/i.test(
        lowerMessage
      )
    ) {
      return 'purchase';
    }

    // Information-seeking
    if (
      /cuéntame|tell me|información|information|cómo|how|qué|what|dónde|where/i.test(
        lowerMessage
      )
    ) {
      return 'information';
    }

    // Support/Help
    if (/problema|problem|error|help|ayuda|no funciona|not working|broken/i.test(lowerMessage)) {
      return 'support';
    }

    // Complaints
    if (/queja|complaint|molesto|upset|insatisfecho|unhappy|mal|bad|terrible/i.test(lowerMessage)) {
      return 'complaint';
    }

    // Indecision
    if (/no sé|not sure|dudoso|hesitant|indeciso|uncertain|confundido|confused/i.test(lowerMessage)) {
      return 'indecision';
    }

    return 'other';
  }

  /**
   * Define immediate objective based on intent
   */
  static defineObjective(intent: Intent, hasContext: boolean): Objective {
    switch (intent) {
      case 'purchase':
        return 'close_sale';
      case 'information':
        return 'request_info';
      case 'support':
        return 'resolve_problem';
      case 'complaint':
        return hasContext ? 'resolve_problem' : 'escalate_human';
      case 'indecision':
        return 'recommend_product';
      default:
        return 'request_info';
    }
  }

  /**
   * Evaluate context and determine next action
   */
  static evaluateContext(
    message: string,
    userMemory: any,
    conversationHistory: Message[],
    intent: Intent
  ): {
    hasEnoughInfo: boolean;
    requiresExternalAction: boolean;
    shouldSaveMemory: boolean;
  } {
    // Check if we have enough information
    const hasEnoughInfo =
      conversationHistory.length > 2 || (userMemory?.persistent?.preferences && Object.keys(userMemory.persistent.preferences).length > 0);

    // Some intents always require external action
    const requiresExternalAction = ['purchase', 'support', 'complaint'].includes(intent);

    // Determine if we should save memory
    const shouldSaveMemory =
      intent === 'purchase' ||
      (userMemory?.persistent?.preferences && Object.keys(userMemory.persistent.preferences).length > 0) ||
      /preferencia|prefer|me gusta|like|siempre|always/i.test(message);

    return {
      hasEnoughInfo,
      requiresExternalAction,
      shouldSaveMemory,
    };
  }

  /**
   * Build complete decision context
   */
  static buildDecisionContext(
    message: string,
    userMemory: any,
    conversationHistory: Message[],
    tenant: Tenant
  ): DecisionContext {
    const intent = this.classifyIntent(message);
    const objective = this.defineObjective(intent, conversationHistory.length > 0);

    const { hasEnoughInfo, requiresExternalAction, shouldSaveMemory } = this.evaluateContext(
      message,
      userMemory,
      conversationHistory,
      intent
    );

    // Calculate confidence based on message clarity and context
    const confidence = this.calculateConfidence(message, conversationHistory, intent);

    return {
      intent,
      objective,
      hasEnoughInfo,
      requiresExternalAction,
      shouldSaveMemory,
      confidence,
    };
  }

  /**
   * Calculate confidence level for the decision
   */
  private static calculateConfidence(
    message: string,
    conversationHistory: Message[],
    intent: Intent
  ): number {
    let confidence = 0.5; // Base confidence

    // Boost if message is clear and specific
    if (message.length > 50) confidence += 0.15;
    if (message.length > 100) confidence += 0.1;

    // Boost based on conversation history
    confidence += Math.min(conversationHistory.length * 0.05, 0.2);

    // Boost if intent is clear (not 'other')
    if (intent !== 'other') confidence += 0.1;

    // Ensure confidence is between 0 and 1
    return Math.min(Math.max(confidence, 0), 1);
  }

  /**
   * Determine if escalation to human is needed
   */
  static shouldEscalateToHuman(context: DecisionContext, intent: Intent): boolean {
    // Always escalate complaints with low confidence
    if (intent === 'complaint' && context.confidence < 0.6) return true;

    // Escalate if objective is escalate_human
    if (context.objective === 'escalate_human') return true;

    // Escalate complex support issues
    if (intent === 'support' && !context.hasEnoughInfo && context.confidence < 0.5) return true;

    return false;
  }
}

export default DecisionEngine;
