import type { FastifyPluginAsync } from "fastify";
import { authenticate } from "./auth.middleware.js";
import {
  loginController,
  logoutController,
  meController,
  refreshController,
  registerController,
} from "./auth.controller.js";

const safeUserSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    email: { type: "string", format: "email" },
    fullName: { type: "string" },
    phoneNumber: { type: "string", nullable: true },
    role: { type: "string", enum: ["USER", "RESTAURANT", "ADMIN"] },
    isActive: { type: "boolean" },
    emailVerified: { type: "boolean" },
    isEvaluationUser: { type: "boolean" },
    managedRestaurantId: { type: "string", nullable: true },
    lastLoginAt: { type: "string", format: "date-time", nullable: true },
    createdAt: { type: "string", format: "date-time" },
    updatedAt: { type: "string", format: "date-time" },
    profile: { type: "object", nullable: true, additionalProperties: true },
  },
};

const tokensSchema = {
  type: "object",
  properties: {
    accessToken: { type: "string" },
    refreshToken: { type: "string" },
    tokenType: { type: "string", enum: ["Bearer"] },
    expiresIn: { type: "string" },
  },
};

export const authRoutes: FastifyPluginAsync = async (fastify) => {
  const { auth: authLimit, refresh: refreshLimit } =
    fastify.appConfig.rateLimit;

  fastify.post(
    "/api/auth/register",
    {
      config: { rateLimit: authLimit },
      schema: {
        tags: ["Auth"],
        summary: "Register a new user account",
        body: {
          type: "object",
          required: ["fullName", "email", "password"],
          properties: {
            fullName: { type: "string", example: "Test User" },
            email: {
              type: "string",
              format: "email",
              example: "test@example.com",
            },
            password: { type: "string", example: "StrongPassword123!" },
            phoneNumber: { type: "string", example: "9876543210" },
          },
        },
        response: {
          201: {
            type: "object",
            properties: {
              user: safeUserSchema,
              tokens: tokensSchema,
            },
          },
        },
      },
    },
    registerController,
  );

  fastify.post(
    "/api/auth/login",
    {
      config: { rateLimit: authLimit },
      schema: {
        tags: ["Auth"],
        summary: "Authenticate with email and password",
        body: {
          type: "object",
          required: ["email", "password"],
          properties: {
            email: {
              type: "string",
              format: "email",
              example: "test@example.com",
            },
            password: { type: "string", example: "StrongPassword123!" },
          },
        },
        response: {
          200: {
            type: "object",
            properties: {
              user: safeUserSchema,
              tokens: tokensSchema,
            },
          },
        },
      },
    },
    loginController,
  );

  fastify.post(
    "/api/auth/refresh",
    {
      config: { rateLimit: refreshLimit },
      schema: {
        tags: ["Auth"],
        summary: "Rotate refresh token and issue a new access token pair",
        body: {
          type: "object",
          properties: {
            refreshToken: { type: "string" },
          },
        },
        response: {
          200: {
            type: "object",
            properties: {
              tokens: tokensSchema,
            },
          },
        },
      },
    },
    refreshController,
  );

  fastify.post(
    "/api/auth/logout",
    {
      schema: {
        tags: ["Auth"],
        summary: "Revoke the active refresh-token session and clear cookie",
        body: {
          type: "object",
          properties: {
            refreshToken: { type: "string" },
          },
        },
        response: {
          200: {
            type: "object",
            properties: {
              success: { type: "boolean" },
            },
          },
        },
      },
    },
    logoutController,
  );

  fastify.get(
    "/api/auth/me",
    {
      preHandler: [authenticate],
      schema: {
        tags: ["Auth"],
        summary: "Return authenticated user details and profile",
        security: [{ bearerAuth: [] }],
        response: {
          200: {
            type: "object",
            properties: {
              user: safeUserSchema,
            },
          },
        },
      },
    },
    meController,
  );
};
