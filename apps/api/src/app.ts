import type { IncomingMessage, ServerResponse } from "node:http";
import Fastify, { type FastifyInstance } from "fastify";
import {
  checkDatabaseHealth,
  type OrderStatus,
  type PrismaClient,
} from "@twiggy-genie/database";
import { loadAppConfig, type AppConfig } from "./config/env.js";
import { errorHandler } from "./middleware/error-handler.js";
import {
  PrismaAddressesRepository,
  type AddressesRepository,
} from "./modules/addresses/addresses.repository.js";
import { addressesRoutes } from "./modules/addresses/addresses.routes.js";
import { AddressesService } from "./modules/addresses/addresses.service.js";
import {
  PrismaAuthRepository,
  type AuthRepository,
} from "./modules/auth/auth.repository.js";
import { authRoutes } from "./modules/auth/auth.routes.js";
import { AuthService } from "./modules/auth/auth.service.js";
import {
  Argon2PasswordService,
  type PasswordService,
} from "./modules/auth/password.service.js";
import { TokenService } from "./modules/auth/token.service.js";
import {
  PrismaCartRepository,
  type CartRepository,
} from "./modules/cart/cart.repository.js";
import { cartRoutes } from "./modules/cart/cart.routes.js";
import { CartService, type CartAuditLogger } from "./modules/cart/cart.service.js";
import { evaluationRoutes } from "./modules/evaluation/evaluation.routes.js";
import { EvaluationService } from "./modules/evaluation/evaluation.service.js";
import { FoodSafetyService } from "./modules/food-safety/food-safety.service.js";
import {
  PrismaMenuRepository,
  type MenuRepository,
} from "./modules/menus/menu.repository.js";
import { menuRoutes } from "./modules/menus/menu.routes.js";
import { MenuService } from "./modules/menus/menu.service.js";
import {
  SecurityEventService,
  type SecurityEventSink,
} from "./modules/security/index.js";
import type { LanguageModel } from "ai";
import {
  McpSessionManager,
  mcpRoutes,
  type McpAuditLogger,
} from "./modules/mcp/index.js";
import {
  ActionPolicyService,
  AgentOrchestrator,
  ConfirmationPolicyService,
  ConversationContextService,
  ConversationMemoryService,
  ConversationService,
  GenieAgent,
  PrismaConversationRepository,
  PrismaTokenUsageRepository,
  TokenUsageService,
  chatRoutes,
  type ConversationRepository,
  type McpClientFactory,
  type TokenUsageRepository,
} from "./modules/agent/index.js";
import {
  PrismaOrderRepository,
  type OrderRepository,
} from "./modules/orders/order.repository.js";
import { orderRoutes } from "./modules/orders/order.routes.js";
import {
  OrderService,
  type OrderAuditLogger,
} from "./modules/orders/order.service.js";
import {
  InMemoryNotificationRepository,
  PrismaNotificationRepository,
  type NotificationRepository,
} from "./modules/notifications/notification.repository.js";
import { notificationRoutes } from "./modules/notifications/notification.routes.js";
import { NotificationService } from "./modules/notifications/notification.service.js";
import { DeliverySimulatorService } from "./modules/orders/services/delivery-simulator.service.js";
import { OrderEventBus } from "./modules/orders/services/order-event-bus.js";
import { OrderLifecycleService } from "./modules/orders/services/order-lifecycle.service.js";
import { PricingService } from "./modules/pricing/pricing.service.js";
import {
  PrismaProfileRepository,
  type ProfileRepository,
} from "./modules/profile/profile.repository.js";
import { profileRoutes } from "./modules/profile/profile.routes.js";
import { ProfileService } from "./modules/profile/profile.service.js";
import {
  PrismaRestaurantRepository,
  type RestaurantRepository,
} from "./modules/restaurants/restaurant.repository.js";
import { adminRoutes } from "./modules/admin/admin.routes.js";
import { partnerRoutes } from "./modules/partner/partner.routes.js";
import { restaurantRoutes } from "./modules/restaurants/restaurant.routes.js";
import { RestaurantService } from "./modules/restaurants/restaurant.service.js";
import {
  InMemoryTasteDnaRepository,
  PrismaTasteDnaRepository,
  tasteDnaRoutes,
  TasteDnaService,
  type TasteDnaRepository,
} from "./modules/taste-dna/index.js";
import {
  InMemoryQuestsRepository,
  PrismaQuestsRepository,
  QuestsAiService,
  questsRoutes,
  QuestsService,
  type QuestsRepository,
} from "./modules/quests/index.js";
import { createGeminiLanguageModel } from "./modules/agent/llm/gemini-provider.js";
import { observabilityPlugin } from "./plugins/observability.js";
import { prismaPlugin } from "./plugins/prisma.js";
import { securityPlugin } from "./plugins/security.js";
import { swaggerPlugin } from "./plugins/swagger.js";

export interface BuildAppOptions {
  config?: AppConfig;
  prisma?: PrismaClient | null;
  authRepository?: AuthRepository;
  profileRepository?: ProfileRepository;
  addressesRepository?: AddressesRepository;
  restaurantRepository?: RestaurantRepository;
  menuRepository?: MenuRepository;
  cartRepository?: CartRepository;
  orderRepository?: OrderRepository;
  notificationRepository?: NotificationRepository;
  questsRepository?: QuestsRepository;
  conversationRepository?: ConversationRepository;
  tokenUsageRepository?: TokenUsageRepository;
  tasteDnaRepository?: TasteDnaRepository;
  languageModel?: LanguageModel;
  mcpClientFactory?: McpClientFactory;
  passwordService?: PasswordService;
  cartAuditLogger?: CartAuditLogger;
  orderAuditLogger?: OrderAuditLogger;
  mcpAuditLogger?: McpAuditLogger;
  securityEventSink?: SecurityEventSink;
}

export async function buildApp(
  options: BuildAppOptions = {},
): Promise<FastifyInstance> {
  const config = options.config ?? loadAppConfig();

  const app = Fastify({
    ajv: {
      customOptions: {
        keywords: ["example"],
        removeAdditional: false,
      },
    },
    bodyLimit: 1024 * 1024,
    logger:
      config.nodeEnv === "test"
        ? false
        : {
            level: config.logLevel,
            redact: [
              "req.headers.authorization",
              "req.headers.cookie",
              "res.headers['set-cookie']",
              "req.body.password",
              "req.body.refreshToken",
              "req.body.confirmationId",
            ],
          },
    trustProxy: config.isProduction,
  });

  app.decorate("appConfig", config);
  app.decorateRequest("authUser", null);
  app.setErrorHandler(errorHandler);
  app.setValidatorCompiler(() => () => true);

  await app.register(observabilityPlugin);
  await app.register(prismaPlugin, { prisma: options.prisma });
  await app.register(securityPlugin);
  await app.register(swaggerPlugin);

  const requirePrisma = (name: string) => {
    if (!app.prisma) {
      throw new Error(`Prisma client is required when no ${name} is injected`);
    }
    return app.prisma;
  };

  const authRepository =
    options.authRepository ??
    new PrismaAuthRepository(requirePrisma("authRepository"));
  const profileRepository =
    options.profileRepository ??
    new PrismaProfileRepository(requirePrisma("profileRepository"));
  const addressesRepository =
    options.addressesRepository ??
    new PrismaAddressesRepository(requirePrisma("addressesRepository"));
  const restaurantRepository =
    options.restaurantRepository ??
    new PrismaRestaurantRepository(requirePrisma("restaurantRepository"));
  const menuRepository =
    options.menuRepository ??
    new PrismaMenuRepository(requirePrisma("menuRepository"));
  const cartRepository =
    options.cartRepository ??
    new PrismaCartRepository(requirePrisma("cartRepository"));
  const orderRepository =
    options.orderRepository ??
    new PrismaOrderRepository(requirePrisma("orderRepository"));

  const passwordService =
    options.passwordService ?? new Argon2PasswordService();
  const tokenService = new TokenService(config.jwt);
  const foodSafetyService = new FoodSafetyService();
  const pricingService = new PricingService(config.orders.highValueThresholdInr);
  const orderLifecycleService = new OrderLifecycleService();

  const authService = new AuthService(
    authRepository,
    passwordService,
    tokenService,
  );
  const profileService = new ProfileService(profileRepository);
  const addressesService = new AddressesService(addressesRepository);
  const evaluationService = new EvaluationService(
    authRepository,
    passwordService,
    tokenService,
  );
  const restaurantService = new RestaurantService(restaurantRepository);
  const menuService = new MenuService(menuRepository, restaurantRepository);

  const cartAuditLogger: CartAuditLogger =
    options.cartAuditLogger ??
    ((event) => {
      app.log.info({ audit: event }, "cart_audit");
    });
  const cartService = new CartService(
    cartRepository,
    profileRepository,
    foodSafetyService,
    pricingService,
    cartAuditLogger,
  );

  const notificationRepository =
    options.notificationRepository ??
    (app.prisma
      ? new PrismaNotificationRepository(app.prisma)
      : new InMemoryNotificationRepository());
  const notificationService = new NotificationService(notificationRepository);
  const orderEventBus = new OrderEventBus();

  let questsServiceRef: QuestsService | null = null;
  const emitLifecycleSideEffects = async (event: {
    orderId: string;
    userId: string;
    orderNumber: string;
    restaurantName: string;
    status: OrderStatus;
    occurredAt: Date;
  }) => {
    try {
      await notificationService.createOrderLifecycleNotification({
        userId: event.userId,
        orderId: event.orderId,
        orderNumber: event.orderNumber,
        restaurantName: event.restaurantName,
        status: event.status,
        createdAt: event.occurredAt,
      });
    } catch (err) {
      app.log.error({ err, orderId: event.orderId }, "notification_create_failed");
    }
    if (event.status === "DELIVERED" && questsServiceRef) {
      try {
        await questsServiceRef.verifyAndRewardOrder(event.orderId, event.occurredAt);
      } catch (err) {
        app.log.error({ err, orderId: event.orderId }, "quest_verification_failed");
      }
    }
    orderEventBus.publish({
      orderId: event.orderId,
      userId: event.userId,
      status: event.status,
      updatedAt: event.occurredAt.toISOString(),
      isSimulated: event.status !== "PLACED" && event.status !== "CANCELLED",
    });
  };

  const deliverySimulatorService = new DeliverySimulatorService(
    orderRepository,
    orderLifecycleService,
    config.orders.simulator,
    (err) => app.log.error({ err }, "delivery_simulator_tick_failed"),
    (event) =>
      emitLifecycleSideEffects({
        orderId: event.orderId,
        userId: event.userId,
        orderNumber: event.orderNumber,
        restaurantName: event.restaurantName,
        status: event.to,
        occurredAt: event.occurredAt,
      }),
  );

  const orderAuditLogger: OrderAuditLogger =
    options.orderAuditLogger ??
    ((event) => {
      app.log.info({ audit: event }, "order_audit");
    });

  const orderService = new OrderService(
    orderRepository,
    cartRepository,
    restaurantRepository,
    addressesRepository,
    profileRepository,
    foodSafetyService,
    pricingService,
    orderLifecycleService,
    deliverySimulatorService,
    {
      confirmationTtlSeconds: config.orders.confirmationTtlSeconds,
      delivery: config.orders.delivery,
    },
    orderAuditLogger,
    emitLifecycleSideEffects,
  );

  app.decorate("tokenService", tokenService);
  app.decorate("authRepository", authRepository);
  app.decorate("authService", authService);
  app.decorate("profileService", profileService);
  app.decorate("addressesService", addressesService);
  app.decorate("evaluationService", evaluationService);
  app.decorate("foodSafetyService", foodSafetyService);
  app.decorate("pricingService", pricingService);
  app.decorate("restaurantService", restaurantService);
  app.decorate("menuService", menuService);
  app.decorate("cartService", cartService);
  app.decorate("orderLifecycleService", orderLifecycleService);
  app.decorate("deliverySimulatorService", deliverySimulatorService);
  app.decorate("orderEventBus", orderEventBus);
  app.decorate("notificationService", notificationService);
  const mcpAuditLogger: McpAuditLogger =
    options.mcpAuditLogger ??
    ((event) => {
      app.log.info({ mcpAudit: event }, "mcp_audit");
    });
  const mcpSessionManager = new McpSessionManager({
    sessionTtlMs: config.mcp.sessionTtlMs,
    maxSessions: config.mcp.maxSessions,
    auditLogger: mcpAuditLogger,
  });

  const conversationRepository =
    options.conversationRepository ??
    new PrismaConversationRepository(requirePrisma("conversationRepository"));
  const tokenUsageRepository =
    options.tokenUsageRepository ??
    new PrismaTokenUsageRepository(requirePrisma("tokenUsageRepository"));

  const securityEventService = new SecurityEventService(
    options.securityEventSink ??
      ((event) => {
        app.log.warn({ securityEvent: event }, "security_event");
      }),
  );

  const actionPolicy = new ActionPolicyService();
  const confirmationPolicy = new ConfirmationPolicyService();
  const conversationContextService = new ConversationContextService();
  const conversationMemoryService = new ConversationMemoryService();
  const conversationService = new ConversationService(
    conversationRepository,
    confirmationPolicy,
  );
  const tokenUsageService = new TokenUsageService(tokenUsageRepository);
  const tasteDnaRepository =
    options.tasteDnaRepository ??
    (app.prisma
      ? new PrismaTasteDnaRepository(app.prisma)
      : new InMemoryTasteDnaRepository());
  const tasteDnaService = new TasteDnaService(
    tasteDnaRepository,
    profileRepository,
    foodSafetyService,
  );
  const questsRepository =
    options.questsRepository ??
    (app.prisma
      ? new PrismaQuestsRepository(app.prisma)
      : new InMemoryQuestsRepository());
  const questsAiService = new QuestsAiService(() => {
    if (options.languageModel) return options.languageModel;
    if (!config.agent.geminiApiKey) return null;
    return createGeminiLanguageModel({
      apiKey: config.agent.geminiApiKey,
      modelName: config.agent.geminiModel,
      maxOutputTokens: 120,
      temperature: 0.5,
    });
  });
  const questsService = new QuestsService(
    questsRepository,
    profileRepository,
    foodSafetyService,
    tasteDnaService,
    questsAiService,
  );
  questsServiceRef = questsService;
  const agentOrchestrator = new AgentOrchestrator(
    actionPolicy,
    confirmationPolicy,
    conversationContextService,
    securityEventService,
  );
  const genieAgent = new GenieAgent(
    {
      gemini: {
        apiKey: config.agent.geminiApiKey,
        modelName: config.agent.geminiModel,
        maxOutputTokens: config.agent.geminiMaxOutputTokens,
        temperature: config.agent.geminiTemperature,
      },
      mcp: {
        serverUrl: config.agent.mcpServerUrl,
        timeoutMs: config.agent.mcpClientTimeoutMs,
        retryLimit: config.agent.mcpClientRetryLimit,
      },
      maxToolRounds: config.agent.maxToolRounds,
      maxConversationMessages: config.agent.maxConversationMessages,
      toolTimeoutMs: config.agent.toolTimeoutMs,
      agentTimeoutMs: config.agent.agentTimeoutMs,
      security: config.security,
    },
    profileRepository,
    conversationService,
    conversationMemoryService,
    agentOrchestrator,
    tokenUsageService,
    options.languageModel,
    options.mcpClientFactory,
    (userId) => tasteDnaService.getPromptContext(userId),
  );

  app.decorate("orderService", orderService);
  app.decorate("mcpSessionManager", mcpSessionManager);
  app.decorate("conversationService", conversationService);
  app.decorate("genieAgent", genieAgent);
  app.decorate("tasteDnaService", tasteDnaService);
  app.decorate("questsService", questsService);

  app.addHook("onReady", async () => {
    if (config.orders.simulator.enabled && config.nodeEnv !== "test") {
      deliverySimulatorService.start();
    }
  });

  app.addHook("onClose", async () => {
    deliverySimulatorService.stop();
    await mcpSessionManager.closeAll();
  });

  const handleHealth = async (_request: unknown, reply: { status(code: number): { send(body: unknown): void } }) => {
    reply.status(200).send({
      status: "ok",
      service: "twiggy-genie-api",
      mcpMode: config.mcp.statelessMode ? "stateless" : "stateful",
      mcpActiveSessions: mcpSessionManager.activeSessionCount,
    });
  };

  const handleReadiness = async (_request: unknown, reply: { status(code: number): { send(body: unknown): void } }) => {
    if (!app.prisma) {
      reply.status(200).send({ status: "ok", database: "not_attached" });
      return;
    }
    const health = await checkDatabaseHealth(app.prisma);
    reply.status(health.healthy ? 200 : 503).send({
      status: health.healthy ? "ok" : "degraded",
      database: {
        provider: health.provider,
        connected: health.connected,
        healthy: health.healthy,
        databaseVersion: health.databaseVersion,
        counts: health.counts,
      },
    });
  };

  app.get(
    "/",
    {
      schema: { tags: ["Health"], summary: "Service metadata" },
    },
    async () => ({
      service: "twiggy-genie-api",
      status: "ok",
      health: "/api/health",
      mcp: "/mcp",
    }),
  );

  app.get(
    "/health",
    {
      schema: { tags: ["Health"], summary: "Liveness probe" },
    },
    handleHealth,
  );

  app.get(
    "/health/ready",
    {
      schema: { tags: ["Health"], summary: "Database readiness probe" },
    },
    handleReadiness,
  );

  app.get(
    "/api/health",
    {
      schema: {
        tags: ["Health"],
        summary: "Service and database readiness health check",
      },
    },
    handleReadiness,
  );

  await app.register(authRoutes);
  await app.register(profileRoutes);
  await app.register(addressesRoutes);
  await app.register(evaluationRoutes);
  await app.register(restaurantRoutes);
  await app.register(menuRoutes);
  await app.register(cartRoutes);
  await app.register(orderRoutes);
  await app.register(notificationRoutes);
  await app.register(mcpRoutes, {
    sessionManager: mcpSessionManager,
    auditLogger: mcpAuditLogger,
    stateless: config.mcp.statelessMode,
  });
  await app.register(chatRoutes);
  await app.register(tasteDnaRoutes);
  await app.register(questsRoutes);
  await app.register(adminRoutes);
  await app.register(partnerRoutes);

  return app;
}

let serverlessAppPromise: Promise<FastifyInstance> | null = null;

function getServerlessApp(): Promise<FastifyInstance> {
  if (!serverlessAppPromise) {
    const config = loadAppConfig();
    serverlessAppPromise = buildApp({ config })
      .then(async (app) => {
        await app.ready();
        return app;
      })
      .catch((error) => {
        serverlessAppPromise = null;
        throw error;
      });
  }
  return serverlessAppPromise;
}

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  const app = await getServerlessApp();
  app.server.emit("request", req, res);
}
