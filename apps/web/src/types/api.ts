export type Diet = "VEG" | "JAIN" | "EGGETARIAN" | "NONVEG";
export type VegType = "veg" | "egg" | "nonveg";
export type UserRole = "USER" | "RESTAURANT" | "ADMIN";
export type AddressLabel = "HOME" | "WORK" | "OTHER";
export type OrderStatus =
  | "PLACED"
  | "ACCEPTED"
  | "PREPARING"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "CANCELLED";

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface ApiSuccessEnvelope<T, M = Record<string, unknown>> {
  success: true;
  data: T;
  meta: M;
}

export interface ApiErrorEnvelope {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface SafeProfile {
  id: string;
  userId: string;
  diet: Diet;
  allergens: string[];
  preferredCity: string | null;
  budget: number | null;
  spicePreference: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface SafeUser {
  id: string;
  email: string;
  fullName: string;
  phoneNumber: string | null;
  role: UserRole;
  isActive: boolean;
  emailVerified: boolean;
  isEvaluationUser: boolean;
  managedRestaurantId?: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SafeUserWithProfile extends SafeUser {
  profile: SafeProfile | null;
}

export interface AuthTokenPair {
  accessToken: string;
  refreshToken: string;
  tokenType: "Bearer";
  expiresIn: string;
}

export interface AuthResponse {
  user: SafeUserWithProfile;
  tokens: AuthTokenPair;
}

export interface SafeAddress {
  id: string;
  userId: string;
  label: AddressLabel;
  recipientName: string;
  phoneNumber: string;
  addressLine1: string;
  addressLine2: string | null;
  landmark: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  latitude: number | null;
  longitude: number | null;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface OpenHours {
  raw?: string;
  open?: string;
  close?: string;
  closes_next_day?: boolean;
  [key: string]: unknown;
}

export interface RestaurantMenuSummary {
  totalDishes: number;
  vegCount: number;
  eggCount: number;
  nonvegCount: number;
  jainFriendlyCount: number;
  minPrice: string | null;
  maxPrice: string | null;
}

export interface Restaurant {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  latitude: string;
  longitude: string;
  rating: string;
  openHours: OpenHours;
  isOpen: boolean;
  priceBand: number;
}

export interface RestaurantDetail extends Restaurant {
  menuSummary: RestaurantMenuSummary;
}

export interface RestaurantAvailability {
  restaurantId: string;
  name: string;
  isOpen: boolean;
  openHours: OpenHours;
  acceptingOrders: boolean;
  reason: string | null;
}

export interface Dish {
  id: string;
  restaurantId: string;
  name: string;
  vegType: VegType;
  jainFriendly: boolean;
  spiceLevel: number;
  allergens: string[];
  price: string;
  prepMinutes: number;
  rating: string;
}

export interface DishWithRestaurant extends Dish {
  restaurant: {
    id: string;
    name: string;
    city: string;
    cuisine: string;
    isOpen: boolean;
    rating: string;
  };
}

export interface CartRestaurantSummary {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  isOpen: boolean;
}

export interface CartDishSummary {
  id: string;
  name: string;
  vegType: VegType;
  jainFriendly: boolean;
  spiceLevel: number;
  allergens: string[];
  prepMinutes: number;
  rating: string;
}

export interface CartItem {
  id: string;
  dishId: string;
  quantity: number;
  unitPrice: string;
  subtotal: string;
  dish: CartDishSummary;
}

export interface CartView {
  id: string | null;
  status: "ACTIVE" | "CHECKED_OUT" | "ABANDONED" | "EMPTY";
  restaurant: CartRestaurantSummary | null;
  items: CartItem[];
  subtotal: string;
  itemCount: number;
  updatedAt: string | null;
}

export interface AddressSnapshot {
  id: string;
  label: string;
  recipientName: string;
  phoneNumber: string;
  addressLine1: string;
  addressLine2: string | null;
  landmark: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  latitude: string | null;
  longitude: string | null;
}

export interface OrderPricing {
  subtotal: string;
  deliveryFee: string;
  platformFee: string;
  tax: string;
  discount: string;
  total: string;
  currency: string;
}

export interface OrderPreviewItem {
  dishId: string;
  dishName: string;
  quantity: number;
  unitPrice: string;
  itemSubtotal: string;
}

export interface DeliveryEtaEstimate {
  estimatedDeliveryMinutes: number;
  prepMinutes?: number;
  travelMinutes?: number;
  distanceKm?: number;
  simulated?: boolean;
  [key: string]: unknown;
}

export interface OrderPreview {
  confirmationId: string;
  expiresAt: string;
  requiresHighValueApproval: boolean;
  highValueThreshold: string;
  restaurant: CartRestaurantSummary;
  deliveryAddress: AddressSnapshot;
  items: OrderPreviewItem[];
  pricing: OrderPricing;
  estimatedDeliveryMinutes: number | null;
  etaDetails: DeliveryEtaEstimate | null;
  specialInstructions: string | null;
}

export interface OrderStatusHistoryEntry {
  previousStatus: OrderStatus | null;
  newStatus: OrderStatus;
  description: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface OrderItem {
  id: string;
  dishId: string;
  dishName: string;
  quantity: number;
  unitPrice: string;
  itemSubtotal: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  restaurant: {
    id: string;
    name: string;
    city: string;
    cuisine: string;
  };
  deliveryAddress: AddressSnapshot;
  items: OrderItem[];
  pricing: OrderPricing;
  specialInstructions: string | null;
  estimatedDeliveryMinutes: number | null;
  placedAt: string;
  acceptedAt: string | null;
  preparingAt: string | null;
  outForDeliveryAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
  cancellation: {
    reason: string;
    cancelledAt: string;
  } | null;
  statusHistory: OrderStatusHistoryEntry[];
  updatedAt: string;
}

export interface OrderTimelineStep {
  status: Exclude<OrderStatus, "CANCELLED">;
  timestamp: string | null;
  completed: boolean;
  current: boolean;
  description: string;
}

export interface OrderTracking {
  orderId: string;
  orderNumber: string;
  status: OrderStatus;
  restaurant?: {
    id: string;
    name: string;
    city: string;
    cuisine: string;
  };
  items?: OrderItem[];
  pricing?: OrderPricing;
  total?: string;
  currency?: string;
  deliveryAddress?: AddressSnapshot;
  placedAt?: string;
  estimatedDeliveryMinutes: number | null;
  estimatedDeliveryAt?: string | null;
  isSimulated?: boolean;
  canCancel?: boolean;
  timeline?: OrderTimelineStep[];
  cancellation?: {
    reason: string;
    cancelledAt: string;
  } | null;
  statusHistory: OrderStatusHistoryEntry[];
  lastUpdatedAt: string;
}

export type NotificationType =
  | "ORDER_PLACED"
  | "ORDER_ACCEPTED"
  | "ORDER_PREPARING"
  | "ORDER_OUT_FOR_DELIVERY"
  | "ORDER_DELIVERED"
  | "ORDER_CANCELLED";

export interface AppNotification {
  id: string;
  orderId: string;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  readAt: string | null;
}

export interface RestaurantQueryParams {
  city?: string;
  cuisine?: string;
  search?: string;
  minRating?: number;
  maxPriceBand?: number;
  isOpen?: boolean;
  page?: number;
  limit?: number;
  sortBy?: "name" | "rating" | "priceBand" | "city";
  sortOrder?: "asc" | "desc";
}

export interface MenuQueryParams {
  vegType?: VegType;
  jainFriendly?: boolean;
  minPrice?: number;
  maxPrice?: number;
  spiceLevel?: number;
  maxSpiceLevel?: number;
  allergens?: string[];
  search?: string;
  page?: number;
  limit?: number;
  sortBy?: "name" | "price" | "rating" | "prepMinutes" | "spiceLevel";
  sortOrder?: "asc" | "desc";
}

export interface DishSearchQueryParams extends MenuQueryParams {
  city?: string;
  onlyOpen?: boolean;
}

export type QuestType =
  | "DAILY"
  | "CUISINE_EXPLORER"
  | "BUDGET_CHALLENGE"
  | "SMART_DISCOVERY";

export type QuestStatus = "ACTIVE" | "COMPLETED" | "CLAIMED" | "EXPIRED";

export interface QuestRecommendedDish {
  id: string;
  name: string;
  price: string;
  rating: string;
  spiceLevel: number;
  vegType: VegType;
  jainFriendly: boolean;
  allergens: string[];
  prepMinutes: number;
  restaurantId: string;
  restaurantName: string;
  restaurantCity: string;
  cuisine: string;
}

export interface UserQuest {
  id: string;
  userId: string;
  templateId: string | null;
  type: QuestType;
  title: string;
  description: string;
  aiNarrative: string | null;
  targetCuisine: string | null;
  targetRestaurantId: string | null;
  targetDishId: string | null;
  maxBudget: number | null;
  minRating: number | null;
  targetCount: number;
  currentCount: number;
  xpReward: number;
  status: QuestStatus;
  periodKey: string;
  criteria: Record<string, unknown>;
  recommendedDishes: QuestRecommendedDish[];
  expiresAt: string;
  completedAt: string | null;
  claimedAt: string | null;
  createdAt: string;
}

export interface QuestCompletion {
  id: string;
  questId: string;
  orderId: string | null;
  qualifyingDishId: string | null;
  qualifyingCuisine: string | null;
  qualifyingTotal: number | null;
  xpAwarded: number;
  completedAt: string;
}

export interface XpTransaction {
  id: string;
  questId: string | null;
  orderId: string | null;
  amount: number;
  reason: string;
  createdAt: string;
}

export interface AchievementItem {
  badgeCode: string;
  title: string;
  description: string;
  xpBonus: number;
  unlocked: boolean;
  unlockedAt: string | null;
}

export interface CuisineExplorerItem {
  cuisine: string;
  explored: boolean;
  orderCount: number;
  availableRestaurants: number;
  starterDishes: QuestRecommendedDish[];
}

export interface QuestsDashboard {
  streak: {
    currentStreak: number;
    longestStreak: number;
    lastActivityDate: string | null;
    totalXp: number;
    level: number;
    xpIntoCurrentLevel: number;
    xpForNextLevel: number;
    levelProgressPercent: number;
    completedQuestsCount: number;
    exploredCuisinesCount: number;
  };
  safetyContext: {
    diet: string;
    allergens: string[];
    preferredCity: string | null;
    budget: number | null;
  };
  tasteContext: {
    archetype: string;
    adventureMode: string;
    spicePreference: number | null;
  };
  activeQuests: UserQuest[];
  completedQuests: UserQuest[];
  recentCompletions: QuestCompletion[];
  xpTransactions: XpTransaction[];
  achievements: AchievementItem[];
  cuisineExplorer: {
    exploredCount: number;
    totalCuisines: number;
    cuisines: CuisineExplorerItem[];
  };
}
