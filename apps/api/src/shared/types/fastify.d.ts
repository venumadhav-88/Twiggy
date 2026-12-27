import type { PrismaClient, UserRole } from "@twiggy-genie/database";
import type { AppConfig } from "../../config/env.js";
import type { AuthRepository } from "../../modules/auth/auth.repository.js";
import type { AuthService } from "../../modules/auth/auth.service.js";
import type { TokenService } from "../../modules/auth/token.service.js";
import type { ProfileService } from "../../modules/profile/profile.service.js";
import type { AddressesService } from "../../modules/addresses/addresses.service.js";
import type { EvaluationService } from "../../modules/evaluation/evaluation.service.js";
import type { FoodSafetyService } from "../../modules/food-safety/food-safety.service.js";
import type { PricingService } from "../../modules/pricing/pricing.service.js";
import type { RestaurantService } from "../../modules/restaurants/restaurant.service.js";
import type { MenuService } from "../../modules/menus/menu.service.js";
import type { CartService } from "../../modules/cart/cart.service.js";
import type { OrderService } from "../../modules/orders/order.service.js";
import type { OrderLifecycleService } from "../../modules/orders/services/order-lifecycle.service.js";
import type { DeliverySimulatorService } from "../../modules/orders/services/delivery-simulator.service.js";
import type { McpSessionManager } from "../../modules/mcp/server/mcp-session.manager.js";
import type { ConversationService } from "../../modules/agent/conversation/conversation.service.js";
import type { GenieAgent } from "../../modules/agent/core/genie-agent.js";
import type { NotificationService } from "../../modules/notifications/notification.service.js";
import type { OrderEventBus } from "../../modules/orders/services/order-event-bus.js";
import type { TasteDnaService } from "../../modules/taste-dna/taste-dna.service.js";
import type { QuestsService } from "../../modules/quests/quests.service.js";

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  managedRestaurantId: string | null;
  isEvaluationUser: boolean;
  isActive: boolean;
}

declare module "fastify" {
  interface FastifyInstance {
    appConfig: AppConfig;
    prisma: PrismaClient | null;
    tokenService: TokenService;
    authRepository: AuthRepository;
    authService: AuthService;
    profileService: ProfileService;
    addressesService: AddressesService;
    evaluationService: EvaluationService;
    foodSafetyService: FoodSafetyService;
    pricingService: PricingService;
    restaurantService: RestaurantService;
    menuService: MenuService;
    cartService: CartService;
    orderLifecycleService: OrderLifecycleService;
    deliverySimulatorService: DeliverySimulatorService;
    orderEventBus: OrderEventBus;
    notificationService: NotificationService;
    orderService: OrderService;
    mcpSessionManager: McpSessionManager;
    conversationService: ConversationService;
    genieAgent: GenieAgent;
    tasteDnaService: TasteDnaService;
    questsService: QuestsService;
  }

  interface FastifyRequest {
    authUser: AuthenticatedUser | null;
  }
}
