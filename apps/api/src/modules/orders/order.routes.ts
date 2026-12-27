import { timingSafeEqual } from "node:crypto";
import type { FastifyPluginAsync } from "fastify";
import { authenticate } from "../../middleware/authenticate.js";
import {
  approveHighValueController,
  cancelOrderController,
  getOrderController,
  listOrdersController,
  orderEventsController,
  placeOrderController,
  previewOrderController,
  trackOrderController,
} from "./order.controller.js";

export const orderRoutes: FastifyPluginAsync = async (fastify) => {
  const writeRateLimit = {
    max: Math.max(fastify.appConfig.rateLimit.global.max, 30),
    timeWindow: fastify.appConfig.rateLimit.global.timeWindow,
  };

  fastify.post(
    "/api/orders/preview",
    {
      preHandler: [authenticate],
      config: { rateLimit: writeRateLimit },
      schema: {
        tags: ["Orders"],
        summary: "Preview order totals, ETA, and issue a short-lived one-time confirmation ID",
        security: [{ bearerAuth: [] }],
        body: {
          type: "object",
          required: ["addressId"],
          additionalProperties: false,
          properties: {
            addressId: { type: "string", format: "uuid" },
            specialInstructions: { type: "string", maxLength: 500 },
          },
        },
      },
    },
    previewOrderController,
  );

  fastify.post(
    "/api/orders/:confirmationId/approve-high-value",
    {
      preHandler: [authenticate],
      config: { rateLimit: writeRateLimit },
      schema: {
        tags: ["Orders"],
        summary: "Record explicit user approval for orders above the ₹2,000 threshold",
        security: [{ bearerAuth: [] }],
        params: {
          type: "object",
          required: ["confirmationId"],
          properties: { confirmationId: { type: "string" } },
        },
        body: {
          type: "object",
          required: ["approved"],
          additionalProperties: false,
          properties: {
            approved: { type: "boolean", enum: [true], example: true },
          },
        },
      },
    },
    approveHighValueController,
  );

  fastify.post(
    "/api/orders/place",
    {
      preHandler: [authenticate],
      config: { rateLimit: writeRateLimit },
      schema: {
        tags: ["Orders"],
        summary: "Atomically place an order using a valid, unused, unexpired confirmation ID",
        security: [{ bearerAuth: [] }],
        body: {
          type: "object",
          required: ["confirmationId"],
          additionalProperties: false,
          properties: {
            confirmationId: { type: "string" },
          },
        },
      },
    },
    placeOrderController,
  );

  fastify.get(
    "/api/orders",
    {
      preHandler: [authenticate],
      schema: {
        tags: ["Orders"],
        summary: "List authenticated user's order history with pagination and date/status filters",
        security: [{ bearerAuth: [] }],
        querystring: {
          type: "object",
          properties: {
            status: {
              type: "string",
              enum: [
                "PLACED",
                "ACCEPTED",
                "PREPARING",
                "OUT_FOR_DELIVERY",
                "DELIVERED",
                "CANCELLED",
              ],
            },
            page: { type: "integer", minimum: 1, default: 1 },
            limit: { type: "integer", minimum: 1, maximum: 100, default: 20 },
            fromDate: { type: "string", format: "date-time" },
            toDate: { type: "string", format: "date-time" },
          },
        },
      },
    },
    listOrdersController,
  );

  fastify.get(
    "/api/orders/:orderId",
    {
      preHandler: [authenticate],
      schema: {
        tags: ["Orders"],
        summary: "Retrieve complete details and historical snapshots for an owned order",
        security: [{ bearerAuth: [] }],
        params: {
          type: "object",
          required: ["orderId"],
          properties: { orderId: { type: "string", format: "uuid" } },
        },
      },
    },
    getOrderController,
  );

  fastify.get(
    "/api/orders/:orderId/track",
    {
      preHandler: [authenticate],
      schema: {
        tags: ["Orders"],
        summary: "Track status history, timeline, and simulated ETA for an owned order",
        security: [{ bearerAuth: [] }],
        params: {
          type: "object",
          required: ["orderId"],
          properties: { orderId: { type: "string", format: "uuid" } },
        },
      },
    },
    trackOrderController,
  );

  fastify.get(
    "/api/orders/:orderId/events",
    {
      preHandler: [authenticate],
      schema: {
        tags: ["Orders"],
        summary: "Subscribe to real-time SSE order lifecycle updates for an owned order",
        security: [{ bearerAuth: [] }],
        params: {
          type: "object",
          required: ["orderId"],
          properties: { orderId: { type: "string", format: "uuid" } },
        },
      },
    },
    orderEventsController,
  );

  fastify.post(
    "/api/orders/:orderId/cancel",
    {
      preHandler: [authenticate],
      config: { rateLimit: writeRateLimit },
      schema: {
        tags: ["Orders"],
        summary: "Cancel an owned order while in PLACED status",
        security: [{ bearerAuth: [] }],
        params: {
          type: "object",
          required: ["orderId"],
          properties: { orderId: { type: "string", format: "uuid" } },
        },
        body: {
          type: "object",
          required: ["reason"],
          additionalProperties: false,
          properties: {
            reason: { type: "string", minLength: 3, maxLength: 500 },
          },
        },
      },
    },
    cancelOrderController,
  );

  // Scheduled delivery simulator trigger for serverless deployments (Vercel Schedules / Cron).
  fastify.post(
    "/api/internal/simulator/tick",
    {
      schema: {
        tags: ["Internal"],
        summary: "Advance due simulated orders atomically (CRON_SECRET protected)",
      },
    },
    async (request, reply) => {
      const secret = fastify.appConfig.cronSecret;
      const authHeader = request.headers.authorization;
      if (!secret || !authHeader || !authHeader.startsWith("Bearer ")) {
        reply.status(401).send({
          success: false,
          error: { code: "UNAUTHORIZED", message: "Unauthorized" },
        });
        return;
      }

      const providedBuf = Buffer.from(authHeader.slice("Bearer ".length), "utf8");
      const expectedBuf = Buffer.from(secret, "utf8");
      if (
        providedBuf.length !== expectedBuf.length ||
        !timingSafeEqual(providedBuf, expectedBuf)
      ) {
        reply.status(401).send({
          success: false,
          error: { code: "UNAUTHORIZED", message: "Unauthorized" },
        });
        return;
      }

      const result = await fastify.deliverySimulatorService.tick();
      reply.status(200).send({
        success: true,
        data: result,
      });
    },
  );
};
