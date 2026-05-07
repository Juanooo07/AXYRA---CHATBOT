/**
 * Memory management system - Handles short-term, persistent, and intelligent memory
 */

import { User, UserMemory, ConversationContext, PersistentMemory, IntelligentInference, Message } from '../types';
import { supabase } from '../utils/supabase';
import logger from '../utils/logger';

export class MemoryManager {
  /**
   * Get or create user memory
   */
  static async getUserMemory(userId: string): Promise<UserMemory> {
    try {
      const { data, error } = await supabase
        .from('user_memory')
        .select('*')
        .eq('user_id', userId)
        .single();

      if (error && error.code !== 'PGRST116') {
        logger.error('Error fetching user memory:', error);
        throw error;
      }

      if (data) {
        return {
          shortTerm: data.short_term || {},
          persistent: data.persistent || {},
          intelligent: data.intelligent || {},
        };
      }

      // Create default memory if doesn't exist
      return this.createDefaultMemory();
    } catch (error) {
      logger.error('Error getting user memory:', error);
      return this.createDefaultMemory();
    }
  }

  /**
   * Save or update user memory
   */
  static async saveUserMemory(userId: string, memory: UserMemory): Promise<void> {
    try {
      const { error } = await supabase
        .from('user_memory')
        .upsert({
          user_id: userId,
          short_term: memory.shortTerm,
          persistent: memory.persistent,
          intelligent: memory.intelligent,
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', userId);

      if (error) {
        logger.error('Error saving user memory:', error);
        throw error;
      }

      logger.info(`Memory saved for user ${userId}`);
    } catch (error) {
      logger.error('Error saving user memory:', error);
    }
  }

  /**
   * Update short-term memory (conversation context)
   */
  static updateShortTermMemory(
    memory: UserMemory,
    messages: Message[],
    currentIntent: string
  ): UserMemory {
    const updated = { ...memory };

    updated.shortTerm = {
      recentMessages: messages.slice(-10), // Keep last 10 messages
      currentIntent: currentIntent as any,
      conversationState: updated.shortTerm.conversationState || {},
    };

    return updated;
  }

  /**
   * Update persistent memory with new data
   */
  static updatePersistentMemory(
    memory: UserMemory,
    data: Partial<PersistentMemory>
  ): UserMemory {
    const updated = { ...memory };

    updated.persistent = {
      ...updated.persistent,
      ...data,
      preferences: {
        ...updated.persistent?.preferences,
        ...data.preferences,
      },
    };

    return updated;
  }

  /**
   * Calculate intelligent inferences based on user behavior
   */
  static calculateIntelligentInferences(
    memory: UserMemory,
    purchaseHistory: any[] = []
  ): IntelligentInference {
    const preferences = memory.persistent?.preferences || {};
    const purchases = memory.persistent?.purchaseHistory || [];

    // Extract behavior patterns
    const behaviorPatterns = this.extractBehaviorPatterns(memory);

    // Identify product preferences
    const preferredCategories = this.extractProductCategories(purchases);

    // Calculate LTV (simplified)
    const ltv = this.calculateLifetimeValue(purchases);

    // Calculate churn risk
    const churnRisk = this.calculateChurnRisk(memory);

    // Calculate loyalty score
    const loyaltyScore = this.calculateLoyaltyScore(memory, purchases);

    return {
      behaviorPatterns,
      preferredProductCategories: preferredCategories,
      estimatedLifetimeValue: ltv,
      riskOfChurn: churnRisk,
      loyaltyScore,
    };
  }

  /**
   * Extract behavior patterns from memory
   */
  private static extractBehaviorPatterns(memory: UserMemory): string[] {
    const patterns: string[] = [];
    const messages = memory.shortTerm?.recentMessages || [];

    if (messages.length > 0) {
      patterns.push('active_user');
    }

    if (memory.persistent?.purchaseHistory && memory.persistent.purchaseHistory.length > 0) {
      patterns.push('paying_customer');
    }

    if (memory.persistent?.supportHistory && memory.persistent.supportHistory.length > 0) {
      patterns.push('support_inquirer');
    }

    const preferences = memory.persistent?.preferences || {};
    if (Object.keys(preferences).length > 3) {
      patterns.push('preference_provider');
    }

    return patterns;
  }

  /**
   * Extract product categories from purchase history
   */
  private static extractProductCategories(purchases: any[]): string[] {
    const categories = new Set<string>();

    for (const purchase of purchases || []) {
      if (purchase.products) {
        purchase.products.forEach((p: any) => {
          if (p.category) categories.add(p.category);
        });
      }
    }

    return Array.from(categories);
  }

  /**
   * Calculate estimated lifetime value
   */
  private static calculateLifetimeValue(purchases: any[]): number {
    let total = 0;

    for (const purchase of purchases || []) {
      if (purchase.total) total += purchase.total;
    }

    return total;
  }

  /**
   * Calculate churn risk (0-1, higher = more risk)
   */
  private static calculateChurnRisk(memory: UserMemory): number {
    let risk = 0.5; // Base risk

    // If no recent activity, increase risk
    const recentMessages = memory.shortTerm?.recentMessages || [];
    if (recentMessages.length === 0) {
      risk += 0.3;
    }

    // If multiple support tickets, might indicate dissatisfaction
    const supportCount = memory.persistent?.supportHistory?.length || 0;
    if (supportCount > 3) {
      risk += 0.2;
    }

    // If no purchases, increase risk
    if (!memory.persistent?.purchaseHistory || memory.persistent.purchaseHistory.length === 0) {
      risk += 0.1;
    }

    return Math.min(risk, 1);
  }

  /**
   * Calculate loyalty score (0-1, higher = more loyal)
   */
  private static calculateLoyaltyScore(memory: UserMemory, purchases: any[]): number {
    let score = 0;

    // Purchase frequency
    const purchaseCount = purchases?.length || 0;
    score += Math.min(purchaseCount * 0.1, 0.3);

    // Support satisfaction (inferred from low complaint count)
    const complaints = memory.persistent?.supportHistory?.filter((t: any) => t.status === 'complaint') || [];
    score += Math.max(0.3 - complaints.length * 0.05, 0);

    // Preference sharing (indicates engagement)
    const preferences = memory.persistent?.preferences || {};
    score += Math.min(Object.keys(preferences).length * 0.05, 0.2);

    // Recent activity
    const recentMessages = memory.shortTerm?.recentMessages || [];
    if (recentMessages.length > 0) score += 0.2;

    return Math.min(score, 1);
  }

  /**
   * Create default memory structure
   */
  private static createDefaultMemory(): UserMemory {
    return {
      shortTerm: {
        recentMessages: [],
        conversationState: {},
      },
      persistent: {
        preferences: {},
        purchaseHistory: [],
        supportHistory: [],
        customData: {},
      },
      intelligent: {
        behaviorPatterns: [],
        preferredProductCategories: [],
        estimatedLifetimeValue: 0,
        riskOfChurn: 0.5,
        loyaltyScore: 0,
      },
    };
  }
}

export default MemoryManager;
