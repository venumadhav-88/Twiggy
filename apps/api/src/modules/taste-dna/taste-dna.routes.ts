import type { FastifyPluginAsync } from "fastify";
import { authenticate } from "../../middleware/authenticate.js";
import { UnauthorizedError } from "../../shared/errors/app-error.js";
import { ok } from "../../shared/utils/response.js";
import { parseOrThrow } from "../../shared/utils/validation.js";
import {
  adventureModeSchema,
  tasteDnaUpdateSchema,
  tasteFeedbackIdParamSchema,
  tasteFeedbackSchema,
  tasteRecommendationsQuerySchema,
} from "./taste-dna.schemas.js";

export const tasteDnaRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get(
    "/api/taste-dna",
    {
      preHandler: [authenticate],
      schema: {
        tags: ["Taste DNA"],
        summary: "Retrieve the authenticated user's Taste DNA profile, radar axes, cuisines, and feedback",
        security: [{ bearerAuth: [] }],
      },
    },
    async (request, reply) => {
      if (!request.authUser) throw new UnauthorizedError("Authentication required");
      const summary = await fastify.tasteDnaService.getSummary(request.authUser.id);
      reply.status(200).send(ok(summary));
    },
  );

  fastify.put(
    "/api/taste-dna",
    {
      preHandler: [authenticate],
      schema: {
        tags: ["Taste DNA"],
        summary: "Save onboarding answers or update explicit Taste DNA preferences",
        security: [{ bearerAuth: [] }],
      },
    },
    async (request, reply) => {
      if (!request.authUser) throw new UnauthorizedError("Authentication required");
      const input = parseOrThrow(tasteDnaUpdateSchema, request.body);
      const summary = await fastify.tasteDnaService.updateProfile(
        request.authUser.id,
        input,
      );
      reply.status(200).send(ok(summary));
    },
  );

  fastify.patch(
    "/api/taste-dna/adventure-mode",
    {
      preHandler: [authenticate],
      schema: {
        tags: ["Taste DNA"],
        summary: "Switch the Genie Adventure Dial mode (COMFORT, BALANCED, EXPLORER)",
        security: [{ bearerAuth: [] }],
      },
    },
    async (request, reply) => {
      if (!request.authUser) throw new UnauthorizedError("Authentication required");
      const { adventureMode } = parseOrThrow(adventureModeSchema, request.body);
      const summary = await fastify.tasteDnaService.setAdventureMode(
        request.authUser.id,
        adventureMode,
      );
      reply.status(200).send(ok(summary));
    },
  );

  fastify.get(
    "/api/taste-dna/recommendations",
    {
      preHandler: [authenticate],
      schema: {
        tags: ["Taste DNA"],
        summary: "Get explainable personalized dish recommendations with hard dietary & allergen safety enforced",
        security: [{ bearerAuth: [] }],
      },
    },
    async (request, reply) => {
      if (!request.authUser) throw new UnauthorizedError("Authentication required");
      const query = parseOrThrow(tasteRecommendationsQuerySchema, request.query);
      const result = await fastify.tasteDnaService.getRecommendations(
        request.authUser.id,
        query,
      );
      reply.status(200).send(ok(result));
    },
  );

  fastify.post(
    "/api/taste-dna/feedback",
    {
      preHandler: [authenticate],
      schema: {
        tags: ["Taste DNA"],
        summary: "Record user dish feedback (view, like, dislike, add_to_cart, order_completed, rating)",
        security: [{ bearerAuth: [] }],
      },
    },
    async (request, reply) => {
      if (!request.authUser) throw new UnauthorizedError("Authentication required");
      const input = parseOrThrow(tasteFeedbackSchema, request.body);
      const result = await fastify.tasteDnaService.recordFeedback(
        request.authUser.id,
        input,
      );
      reply.status(201).send(ok(result));
    },
  );

  fastify.delete(
    "/api/taste-dna/feedback/:id",
    {
      preHandler: [authenticate],
      schema: {
        tags: ["Taste DNA"],
        summary: "Delete a single Taste DNA feedback record owned by the user",
        security: [{ bearerAuth: [] }],
      },
    },
    async (request, reply) => {
      if (!request.authUser) throw new UnauthorizedError("Authentication required");
      const { id } = parseOrThrow(tasteFeedbackIdParamSchema, request.params);
      const summary = await fastify.tasteDnaService.removeFeedback(
        request.authUser.id,
        id,
      );
      reply.status(200).send(ok(summary));
    },
  );

  fastify.post(
    "/api/taste-dna/reset",
    {
      preHandler: [authenticate],
      schema: {
        tags: ["Taste DNA"],
        summary: "Reset explicit and learned Taste DNA preferences while archiving a snapshot",
        security: [{ bearerAuth: [] }],
      },
    },
    async (request, reply) => {
      if (!request.authUser) throw new UnauthorizedError("Authentication required");
      const summary = await fastify.tasteDnaService.resetProfile(request.authUser.id);
      reply.status(200).send(ok(summary));
    },
  );
};
