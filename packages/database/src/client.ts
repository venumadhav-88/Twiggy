import { PrismaClient } from "@prisma/client";
import { loadEnv } from "./env.js";

const globalForPrisma = globalThis as unknown as {
  __twiggyPrisma?: PrismaClient;
};

/**
 * Creates a new PrismaClient instance, optionally overriding the connection URL
 * (used by integration tests targeting a dedicated MySQL test database).
 */
export function createDatabaseClient(databaseUrl?: string): PrismaClient {
  loadEnv();
  const url = databaseUrl ?? process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is not configured. Copy .env.example to .env and set your MySQL connection string.",
    );
  }
  return new PrismaClient({
    datasources: {
      db: { url },
    },
    log: process.env.PRISMA_LOG_QUERIES === "1" ? ["query", "warn", "error"] : ["error"],
  });
}

/**
 * Returns the shared PrismaClient singleton for application runtime usage.
 */
export function getDatabaseClient(): PrismaClient {
  if (!globalForPrisma.__twiggyPrisma) {
    globalForPrisma.__twiggyPrisma = createDatabaseClient();
  }
  return globalForPrisma.__twiggyPrisma;
}

export async function disconnectDatabase(client?: PrismaClient): Promise<void> {
  const target = client ?? globalForPrisma.__twiggyPrisma;
  if (!target) return;
  await target.$disconnect();
  if (!client || client === globalForPrisma.__twiggyPrisma) {
    globalForPrisma.__twiggyPrisma = undefined;
  }
}

export {
  PrismaClient,
  Prisma,
  VegType,
  UserRole,
  Diet,
  AddressLabel,
  CartStatus,
  OrderStatus,
  ConversationRole,
  NotificationType,
  AdventureMode,
  TasteFeedbackType,
  QuestType,
  QuestStatus,
  type User,
  type UserProfile,
  type Address,
  type RefreshToken,
  type Cart,
  type CartItem,
  type Order,
  type OrderItem,
  type OrderConfirmation,
  type OrderStatusHistory,
  type OrderCancellation,
  type Conversation,
  type ConversationMessage,
  type AgentUsageRecord,
  type Notification,
  type TasteProfile,
  type TasteCuisinePreference,
  type TasteFeedback,
  type TasteProfileHistory,
  type QuestTemplate,
  type UserQuest,
  type QuestCompletion,
  type UserXPTransaction,
  type UserAchievement,
  type UserStreak,
} from "@prisma/client";
