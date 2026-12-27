import { loadEnv } from "@twiggy-genie/database";
import { z } from "zod";

const booleanString = z
  .enum(["true", "false", "1", "0"])
  .transform((val) => val === "true" || val === "1");

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  API_HOST: z.string().min(1).default("0.0.0.0"),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),
  DATABASE_URL: z.string().min(1).optional(),
  CORS_ALLOWED_ORIGINS: z.string().default("http://localhost:3000"),
  ENABLE_SWAGGER: booleanString.optional(),

  JWT_ACCESS_SECRET: z
    .string()
    .min(32, "JWT_ACCESS_SECRET must be at least 32 characters"),
  JWT_REFRESH_SECRET: z
    .string()
    .min(32, "JWT_REFRESH_SECRET must be at least 32 characters"),
  JWT_ACCESS_EXPIRES_IN: z.string().min(2).default("15m"),
  JWT_REFRESH_EXPIRES_IN: z.string().min(2).default("7d"),
  JWT_ISSUER: z.string().min(1).default("twiggy-genie"),
  JWT_AUDIENCE: z.string().min(1).default("twiggy-genie-api"),

  COOKIE_SECURE: booleanString.optional(),
  COOKIE_SAME_SITE: z.enum(["strict", "lax", "none"]).default("lax"),
  COOKIE_DOMAIN: z.string().min(1).optional(),

  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(100),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60000),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
  AUTH_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60000),
  REFRESH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
  REFRESH_RATE_LIMIT_WINDOW_MS: z.coerce
    .number()
    .int()
    .positive()
    .default(60000),
  EVAL_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(60),
  EVAL_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60000),

  // Phase 4: Order confirmation, ETA & delivery simulator
  ORDER_CONFIRMATION_TTL_SECONDS: z.coerce
    .number()
    .int()
    .min(30)
    .max(3600)
    .default(600),
  ORDER_HIGH_VALUE_THRESHOLD_INR: z
    .string()
    .regex(/^\d+(\.\d{1,2})?$/)
    .default("2000.00"),
  DELIVERY_AVG_SPEED_KMH: z.coerce.number().positive().max(120).default(25),
  DELIVERY_ROAD_FACTOR: z.coerce.number().min(1).max(3).default(1.3),
  ORDER_SIMULATOR_ENABLED: booleanString.optional(),
  ORDER_SIMULATOR_POLL_INTERVAL_MS: z.coerce
    .number()
    .int()
    .min(100)
    .max(60000)
    .default(2000),
  ORDER_SIMULATOR_ACCEPT_DELAY_SECONDS: z.coerce
    .number()
    .int()
    .min(0)
    .max(3600)
    .default(5),
  ORDER_SIMULATOR_PREPARING_DELAY_SECONDS: z.coerce
    .number()
    .int()
    .min(0)
    .max(3600)
    .default(10),
  ORDER_SIMULATOR_OUT_FOR_DELIVERY_DELAY_SECONDS: z.coerce
    .number()
    .int()
    .min(0)
    .max(3600)
    .default(15),
  ORDER_SIMULATOR_DELIVERY_DELAY_SECONDS: z.coerce
    .number()
    .int()
    .min(0)
    .max(3600)
    .default(30),

  // Phase 5: Remote MCP Streamable HTTP session management
  MCP_STATELESS_MODE: booleanString.optional(),
  MCP_SESSION_TTL_MS: z.coerce
    .number()
    .int()
    .min(60000)
    .max(86400000)
    .default(1800000),
  MCP_MAX_SESSIONS: z.coerce.number().int().min(10).max(10000).default(500),

  // Phase 13: Scheduled background processor secret (required for /api/internal/simulator/tick)
  CRON_SECRET: z.string().min(16).optional(),

  // Phase 6: Gemini AI Agent & Remote MCP Client
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().min(1).default("gemini-2.5-flash"),
  GEMINI_MAX_OUTPUT_TOKENS: z.coerce
    .number()
    .int()
    .min(64)
    .max(65536)
    .default(4096),
  GEMINI_TEMPERATURE: z.coerce.number().min(0).max(2).default(0.3),

  MCP_SERVER_URL: z.string().url().optional(),
  MCP_CLIENT_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .max(120000)
    .default(15000),
  MCP_CLIENT_RETRY_LIMIT: z.coerce.number().int().min(0).max(5).default(2),

  GENIE_MAX_TOOL_ROUNDS: z.coerce.number().int().min(1).max(20).default(8),
  GENIE_MAX_CONVERSATION_MESSAGES: z.coerce
    .number()
    .int()
    .min(2)
    .max(200)
    .default(30),
  GENIE_TOOL_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .max(120000)
    .default(15000),
  GENIE_AGENT_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .max(180000)
    .default(30000),

  // Phase 7: Advanced AI Safety & Security (mandatory checks cannot be disabled in production)
  GENIE_PROMPT_INJECTION_DETECTION: booleanString.default("true"),
  GENIE_STRICT_FOOD_SAFETY: booleanString.default("true"),
  GENIE_MAX_TOOL_OUTPUT_BYTES: z.coerce
    .number()
    .int()
    .min(1024)
    .max(524288)
    .default(65536),
  GENIE_MAX_INPUT_LENGTH: z.coerce
    .number()
    .int()
    .min(100)
    .max(16000)
    .default(4000),
  GENIE_MAX_TOOL_ARGUMENT_BYTES: z.coerce
    .number()
    .int()
    .min(256)
    .max(65536)
    .default(16384),
});

export interface AppConfig {
  nodeEnv: "development" | "test" | "production";
  isProduction: boolean;
  host: string;
  port: number;
  logLevel: "fatal" | "error" | "warn" | "info" | "debug" | "trace" | "silent";
  databaseUrl?: string;
  corsAllowedOrigins: string[];
  enableSwagger: boolean;
  jwt: {
    accessSecret: string;
    refreshSecret: string;
    accessExpiresIn: string;
    refreshExpiresIn: string;
    issuer: string;
    audience: string;
  };
  cookie: {
    secure: boolean;
    sameSite: "strict" | "lax" | "none";
    domain?: string;
    refreshCookieName: string;
  };
  rateLimit: {
    global: { max: number; timeWindow: number };
    auth: { max: number; timeWindow: number };
    refresh: { max: number; timeWindow: number };
    eval: { max: number; timeWindow: number };
  };
  orders: {
    confirmationTtlSeconds: number;
    highValueThresholdInr: string;
    delivery: {
      averageSpeedKmh: number;
      roadFactor: number;
    };
    simulator: {
      enabled: boolean;
      pollIntervalMs: number;
      acceptDelaySeconds: number;
      preparingDelaySeconds: number;
      outForDeliveryDelaySeconds: number;
      deliveryDelaySeconds: number;
    };
  };
  mcp: {
    statelessMode: boolean;
    sessionTtlMs: number;
    maxSessions: number;
  };
  cronSecret?: string;
  agent: {
    geminiApiKey?: string;
    geminiModel: string;
    geminiMaxOutputTokens: number;
    geminiTemperature: number;
    mcpServerUrl: string;
    mcpClientTimeoutMs: number;
    mcpClientRetryLimit: number;
    maxToolRounds: number;
    maxConversationMessages: number;
    toolTimeoutMs: number;
    agentTimeoutMs: number;
  };
  security: {
    promptInjectionDetection: boolean;
    strictFoodSafety: boolean;
    maxToolOutputBytes: number;
    maxInputLength: number;
    maxToolArgumentBytes: number;
  };
}

export function loadAppConfig(
  overrides?: Partial<Record<string, string | undefined>>,
): AppConfig {
  loadEnv();
  const source = overrides ? { ...process.env, ...overrides } : process.env;
  const parsed = envSchema.safeParse(source);

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    throw new Error(`Invalid API environment configuration: ${details}`);
  }

  const raw = parsed.data;
  const isProduction = raw.NODE_ENV === "production";

  if (raw.JWT_ACCESS_SECRET === raw.JWT_REFRESH_SECRET) {
    throw new Error(
      "JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be distinct values.",
    );
  }

  if (
    isProduction &&
    (raw.JWT_ACCESS_SECRET.includes("CHANGE_ME") ||
      raw.JWT_REFRESH_SECRET.includes("CHANGE_ME"))
  ) {
    throw new Error(
      "Refusing to start in production with placeholder JWT secrets.",
    );
  }

  const corsAllowedOrigins = raw.CORS_ALLOWED_ORIGINS.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (isProduction && corsAllowedOrigins.includes("*")) {
    throw new Error(
      "CORS_ALLOWED_ORIGINS cannot contain wildcard '*' in production.",
    );
  }

  const cookieSecure = isProduction ? true : (raw.COOKIE_SECURE ?? false);
  const enableSwagger =
    raw.ENABLE_SWAGGER !== undefined ? raw.ENABLE_SWAGGER : !isProduction;

  return {
    nodeEnv: raw.NODE_ENV,
    isProduction,
    host: raw.API_HOST,
    port: raw.API_PORT,
    logLevel: raw.LOG_LEVEL,
    databaseUrl: raw.DATABASE_URL,
    corsAllowedOrigins,
    enableSwagger,
    jwt: {
      accessSecret: raw.JWT_ACCESS_SECRET,
      refreshSecret: raw.JWT_REFRESH_SECRET,
      accessExpiresIn: raw.JWT_ACCESS_EXPIRES_IN,
      refreshExpiresIn: raw.JWT_REFRESH_EXPIRES_IN,
      issuer: raw.JWT_ISSUER,
      audience: raw.JWT_AUDIENCE,
    },
    cookie: {
      secure: cookieSecure,
      sameSite: raw.COOKIE_SAME_SITE,
      domain: raw.COOKIE_DOMAIN,
      refreshCookieName: "twiggy_refresh_token",
    },
    rateLimit: {
      global: { max: raw.RATE_LIMIT_MAX, timeWindow: raw.RATE_LIMIT_WINDOW_MS },
      auth: {
        max: raw.AUTH_RATE_LIMIT_MAX,
        timeWindow: raw.AUTH_RATE_LIMIT_WINDOW_MS,
      },
      refresh: {
        max: raw.REFRESH_RATE_LIMIT_MAX,
        timeWindow: raw.REFRESH_RATE_LIMIT_WINDOW_MS,
      },
      eval: {
        max: raw.EVAL_RATE_LIMIT_MAX,
        timeWindow: raw.EVAL_RATE_LIMIT_WINDOW_MS,
      },
    },
    orders: {
      confirmationTtlSeconds: raw.ORDER_CONFIRMATION_TTL_SECONDS,
      highValueThresholdInr: raw.ORDER_HIGH_VALUE_THRESHOLD_INR,
      delivery: {
        averageSpeedKmh: raw.DELIVERY_AVG_SPEED_KMH,
        roadFactor: raw.DELIVERY_ROAD_FACTOR,
      },
      simulator: {
        enabled:
          raw.ORDER_SIMULATOR_ENABLED !== undefined
            ? raw.ORDER_SIMULATOR_ENABLED
            : raw.NODE_ENV === "development",
        pollIntervalMs: raw.ORDER_SIMULATOR_POLL_INTERVAL_MS,
        acceptDelaySeconds: raw.ORDER_SIMULATOR_ACCEPT_DELAY_SECONDS,
        preparingDelaySeconds: raw.ORDER_SIMULATOR_PREPARING_DELAY_SECONDS,
        outForDeliveryDelaySeconds:
          raw.ORDER_SIMULATOR_OUT_FOR_DELIVERY_DELAY_SECONDS,
        deliveryDelaySeconds: raw.ORDER_SIMULATOR_DELIVERY_DELAY_SECONDS,
      },
    },
    mcp: {
      statelessMode:
        raw.MCP_STATELESS_MODE !== undefined
          ? raw.MCP_STATELESS_MODE
          : process.env.VERCEL === "1",
      sessionTtlMs: raw.MCP_SESSION_TTL_MS,
      maxSessions: raw.MCP_MAX_SESSIONS,
    },
    cronSecret: raw.CRON_SECRET?.trim() || undefined,
    agent: {
      geminiApiKey: raw.GEMINI_API_KEY?.trim() || undefined,
      geminiModel: raw.GEMINI_MODEL,
      geminiMaxOutputTokens: raw.GEMINI_MAX_OUTPUT_TOKENS,
      geminiTemperature: raw.GEMINI_TEMPERATURE,
      mcpServerUrl:
        raw.MCP_SERVER_URL ?? `http://127.0.0.1:${raw.API_PORT}/mcp`,
      mcpClientTimeoutMs: raw.MCP_CLIENT_TIMEOUT_MS,
      mcpClientRetryLimit: raw.MCP_CLIENT_RETRY_LIMIT,
      maxToolRounds: raw.GENIE_MAX_TOOL_ROUNDS,
      maxConversationMessages: raw.GENIE_MAX_CONVERSATION_MESSAGES,
      toolTimeoutMs: raw.GENIE_TOOL_TIMEOUT_MS,
      agentTimeoutMs: raw.GENIE_AGENT_TIMEOUT_MS,
    },
    security: {
      // Production ALWAYS enforces prompt-injection detection and strict food safety.
      promptInjectionDetection: isProduction
        ? true
        : raw.GENIE_PROMPT_INJECTION_DETECTION,
      strictFoodSafety: isProduction ? true : raw.GENIE_STRICT_FOOD_SAFETY,
      maxToolOutputBytes: raw.GENIE_MAX_TOOL_OUTPUT_BYTES,
      maxInputLength: raw.GENIE_MAX_INPUT_LENGTH,
      maxToolArgumentBytes: raw.GENIE_MAX_TOOL_ARGUMENT_BYTES,
    },
  };
}
