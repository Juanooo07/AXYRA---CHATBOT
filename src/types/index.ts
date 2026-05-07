/**
 * Core type definitions for the multitenant chatbot system
 */

export interface Tenant {
  id: string;
  name: string;
  businessDescription: string;
  services: string[];
  policies: { [key: string]: any };
  tone: string;
  goal: string;
  whatsappApiToken?: string;
  whatsappPhoneNumberId?: string;
  whatsappBusinessAccountId?: string;
  instagramApiToken?: string;
  instagramBusinessAccountId?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface User {
  id: string;
  tenantId: string;
  name: string;
  phone?: string;
  email?: string;
  channel: Channel;
  channelUserId: string;
  memory?: UserMemory;
  preferences?: { [key: string]: any };
  createdAt: Date;
  lastInteraction: Date;
}

export interface Account {
  id: string;
  tenantId: string;
  email: string;
  name?: string;
  role: 'admin' | 'user';
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface AuthPayload {
  accountId: string;
  tenantId: string;
  email: string;
  role: 'admin' | 'user';
}

export type Channel = 'whatsapp' | 'instagram';

export interface UserMemory {
  shortTerm: ConversationContext;
  persistent: PersistentMemory;
  intelligent: IntelligentInference;
}

export interface ConversationContext {
  recentMessages: Message[];
  currentIntent?: Intent;
  conversationState: { [key: string]: any };
}

export interface PersistentMemory {
  preferences: { [key: string]: any };
  purchaseHistory: PurchaseRecord[];
  supportHistory: SupportTicket[];
  customData: { [key: string]: any };
}

export interface IntelligentInference {
  behaviorPatterns: string[];
  preferredProductCategories: string[];
  estimatedLifetimeValue: number;
  riskOfChurn: number;
  loyaltyScore: number;
}

export interface Message {
  id: string;
  tenantId: string;
  userId: string;
  conversationId: string;
  content: string;
  channel: Channel;
  direction: 'inbound' | 'outbound';
  timestamp: Date;
  metadata?: { [key: string]: any };
}

export interface Conversation {
  id: string;
  tenantId: string;
  userId: string;
  channel: Channel;
  messages: Message[];
  status: 'active' | 'closed' | 'escalated';
  context: ConversationContext | { [key: string]: any };
  createdAt: Date;
  updatedAt: Date;
}

export type Intent = 
  | 'purchase' 
  | 'information' 
  | 'support' 
  | 'complaint' 
  | 'indecision' 
  | 'other';

export type Objective = 
  | 'close_sale' 
  | 'recommend_product' 
  | 'resolve_problem' 
  | 'request_info' 
  | 'escalate_human';

export interface DecisionContext {
  intent: Intent;
  objective: Objective;
  hasEnoughInfo: boolean;
  requiresExternalAction: boolean;
  shouldSaveMemory: boolean;
  confidence: number;
}

export interface ToolCall {
  action: ToolAction;
  payload: { [key: string]: any };
  timestamp: Date;
  result?: any;
  status: 'pending' | 'success' | 'failed';
}

export type ToolAction = 
  | 'guardar_memoria_usuario'
  | 'obtener_memoria_usuario'
  | 'crear_registro'
  | 'escalar_humano'
  | 'obtener_productos'
  | 'crear_pedido'
  | 'actualizar_ticket_soporte';

export interface DBRecord {
  id: string;
  tenantId: string;
  type: 'pedido' | 'lead' | 'soporte';
  data: any;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface PurchaseRecord {
  id: string;
  date: Date;
  products: ProductPurchase[];
  total: number;
  status: string;
}

export interface ProductPurchase {
  productId: string;
  name: string;
  quantity: number;
  price: number;
}

export interface SupportTicket {
  id: string;
  date: Date;
  issue: string;
  status: string;
  resolution?: string;
}

export interface ChatbotResponse {
  message: string;
  toolCalls?: ToolCall[];
  suggestedActions?: string[];
  metadata?: { [key: string]: any };
}
