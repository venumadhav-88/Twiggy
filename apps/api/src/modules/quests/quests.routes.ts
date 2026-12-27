import type { FastifyPluginAsync } from "fastify";
import { authenticate } from "../../middleware/authenticate.js";
import { UnauthorizedError } from "../../shared/errors/app-error.js";
import { ok } from "../../shared/utils/response.js";
import { parseOrThrow } from "../../shared/utils/validation.js";
import {
  budgetChallengeBodySchema,
  cuisineExplorerQuerySchema,
  generateQuestsBodySchema,
  questIdParamSchema,
} from "./quests.schemas.js";

export const questsRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get(
    "/api/quests",
    {
      preHandler: [authenticate],
      schema: {
        tags: ["Food Quests"],
        summary: "Get active Genie Food Quests, XP, level, streak, achievements, and Cuisine Explorer progress",
        security: [{ bearerAuth: [] }],
      },
    },
    async (request, reply) => {
      if (!request.authUser) throw new UnauthorizedError("Authentication required");
      const dashboard = await fastify.questsService.getDashboard(request.authUser.id);
      reply.status(200).send(ok(dashboard));
    },
  );

  fastify.post(
    "/api/quests/generate",
    {
      preHandler: [authenticate],
      schema: {
        tags: ["Food Quests"],
        summary: "Generate personalized daily and weekly Genie Food Quests using Taste DNA and safety rules",
        security: [{ bearerAuth: [] }],
      },
    },
    async (request, reply) => {
      if (!request.authUser) throw new UnauthorizedError("Authentication required");
      const body = parseOrThrow(generateQuestsBodySchema, request.body);
      await fastify.questsService.generateQuests(request.authUser.id, {
        budgetInr: body.budgetInr,
        includeAiCopy: body.includeAiCopy,
      });
      const dashboard = await fastify.questsService.getDashboard(request.authUser.id);
      reply.status(200).send(ok(dashboard));
    },
  );

  fastify.post(
    "/api/quests/budget-challenge",
    {
      preHandler: [authenticate],
      schema: {
        tags: ["Food Quests"],
        summary: "Create or update a personalized safe Budget Challenge meal mission",
        security: [{ bearerAuth: [] }],
      },
    },
    async (request, reply) => {
      if (!request.authUser) throw new UnauthorizedError("Authentication required");
      const { budgetInr } = parseOrThrow(budgetChallengeBodySchema, request.body);
      const quest = await fastify.questsService.createOrUpdateBudgetChallenge(
        request.authUser.id,
        budgetInr,
      );
      reply.status(201).send(ok(quest));
    },
  );

  fastify.post(
    "/api/quests/:id/claim",
    {
      preHandler: [authenticate],
      schema: {
        tags: ["Food Quests"],
        summary: "Idempotently claim XP reward for a verified COMPLETED quest",
        security: [{ bearerAuth: [] }],
      },
    },
    async (request, reply) => {
      if (!request.authUser) throw new UnauthorizedError("Authentication required");
      const { id } = parseOrThrow(questIdParamSchema, request.params);
      const result = await fastify.questsService.claimCompletedQuest(
        request.authUser.id,
        id,
      );
      reply.status(200).send(ok(result));
    },
  );

  fastify.get(
    "/api/quests/cuisines",
    {
      preHandler: [authenticate],
      schema: {
        tags: ["Food Quests"],
        summary: "Get Cuisine Explorer progress across real catalog cuisines",
        security: [{ bearerAuth: [] }],
      },
    },
    async (request, reply) => {
      if (!request.authUser) throw new UnauthorizedError("Authentication required");
      const query = parseOrThrow(cuisineExplorerQuerySchema, request.query);
      const result = await fastify.questsService.getCuisineExplorer(
        request.authUser.id,
        query.city,
      );
      reply.status(200).send(ok(result));
    },
  );
};
