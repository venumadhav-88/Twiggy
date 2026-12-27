import { randomUUID } from "node:crypto";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { isInitializeRequest } from "@modelcontextprotocol/sdk/types.js";
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from "fastify";
import { buildTrustedMcpContext } from "../services/mcp-context.service.js";
import type {
  McpAuditLogger,
  McpToolDependencies,
} from "../types/mcp-context.types.js";
import { authenticateMcpRequest } from "./mcp-auth.middleware.js";
import { createTwiggyMcpServer } from "./mcp-server.factory.js";
import type { McpSessionManager } from "./mcp-session.manager.js";

export interface McpRoutesOptions {
  sessionManager: McpSessionManager;
  auditLogger?: McpAuditLogger;
  /**
   * When true, each POST /mcp request creates a fresh stateless transport/server
   * (sessionIdGenerator: undefined, enableJsonResponse: true) safe for serverless
   * platforms like Vercel Functions where invocations do not share memory.
   */
  stateless?: boolean;
}

function sendJsonRpcError(
  reply: FastifyReply,
  statusCode: number,
  rpcCode: number,
  message: string,
  appCode?: string,
): void {
  reply.status(statusCode).send({
    jsonrpc: "2.0",
    error: {
      code: rpcCode,
      message,
      ...(appCode ? { data: { code: appCode } } : {}),
    },
    id: null,
  });
}

function getSessionIdHeader(request: FastifyRequest): string | undefined {
  const raw = request.headers["mcp-session-id"];
  if (typeof raw === "string" && raw.trim().length > 0) {
    return raw.trim();
  }
  return undefined;
}

export const mcpRoutes: FastifyPluginAsync<McpRoutesOptions> = async (
  fastify,
  options,
) => {
  const { sessionManager, auditLogger, stateless = false } = options;

  const getDeps = (): McpToolDependencies => ({
    restaurantService: fastify.restaurantService,
    menuService: fastify.menuService,
    cartService: fastify.cartService,
    orderService: fastify.orderService,
  });

  const handleExistingSession = async (
    request: FastifyRequest,
    reply: FastifyReply,
    sessionId: string,
    parsedBody?: unknown,
  ): Promise<void> => {
    const authUser = request.authUser;
    if (!authUser) {
      sendJsonRpcError(
        reply,
        401,
        -32001,
        "Authentication required",
        "AUTHENTICATION_REQUIRED",
      );
      return;
    }

    const session = sessionManager.get(sessionId);
    if (!session) {
      sendJsonRpcError(
        reply,
        404,
        -32000,
        "MCP session not found or expired",
        "SESSION_NOT_FOUND",
      );
      return;
    }

    // Strict principal binding: prevent cross-user session reuse or fixation.
    if (session.userId !== authUser.id) {
      sendJsonRpcError(
        reply,
        403,
        -32003,
        "Forbidden: MCP session belongs to another principal",
        "CROSS_USER_SESSION_FORBIDDEN",
      );
      return;
    }

    reply.hijack();
    await session.transport.handleRequest(request.raw, reply.raw, parsedBody);
  };

  fastify.post(
    "/mcp",
    {
      bodyLimit: 1024 * 1024,
      config: {
        rateLimit: {
          max: Math.max(fastify.appConfig.rateLimit.global.max, 60),
          timeWindow: fastify.appConfig.rateLimit.global.timeWindow,
        },
      },
    },
    async (request, reply) => {
      const authenticated = await authenticateMcpRequest(request, reply);
      if (!authenticated || !request.authUser) return;

      if (stateless) {
        const authUser = request.authUser;
        const context = buildTrustedMcpContext(authUser, request.id);
        const server = createTwiggyMcpServer(context, getDeps(), auditLogger);
        const transport = new StreamableHTTPServerTransport({
          sessionIdGenerator: undefined,
          enableJsonResponse: true,
        });

        let closed = false;
        const cleanup = () => {
          if (closed) return;
          closed = true;
          void transport.close().catch(() => undefined);
          void server.close().catch(() => undefined);
        };
        reply.raw.on("close", cleanup);

        try {
          await server.connect(transport);
          reply.hijack();
          await transport.handleRequest(request.raw, reply.raw, request.body);
        } catch (err) {
          cleanup();
          throw err;
        }
        return;
      }

      const sessionId = getSessionIdHeader(request);
      if (sessionId) {
        await handleExistingSession(request, reply, sessionId, request.body);
        return;
      }

      if (
        !request.body ||
        typeof request.body !== "object" ||
        !isInitializeRequest(request.body)
      ) {
        sendJsonRpcError(
          reply,
          400,
          -32600,
          "Bad Request: missing mcp-session-id header for non-initialization request",
          "INVALID_REQUEST",
        );
        return;
      }

      const authUser = request.authUser;
      const context = buildTrustedMcpContext(authUser, request.id);
      const server = createTwiggyMcpServer(context, getDeps(), auditLogger);

      const transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: () => randomUUID(),
        onsessioninitialized: (initializedSessionId) => {
          sessionManager.register({
            sessionId: initializedSessionId,
            userId: authUser.id,
            isEvaluationUser: authUser.isEvaluationUser,
            server,
            transport,
            createdAt: Date.now(),
            lastAccessedAt: Date.now(),
          });
        },
      });

      transport.onclose = () => {
        if (transport.sessionId) {
          void sessionManager.closeSession(transport.sessionId, "transport_closed");
        }
      };

      await server.connect(transport);
      reply.hijack();
      await transport.handleRequest(request.raw, reply.raw, request.body);
    },
  );

  fastify.get("/mcp", async (request, reply) => {
    const authenticated = await authenticateMcpRequest(request, reply);
    if (!authenticated || !request.authUser) return;

    if (stateless) {
      reply.header("Allow", "POST");
      sendJsonRpcError(
        reply,
        405,
        -32000,
        "Stateless MCP server accepts POST /mcp requests only",
        "METHOD_NOT_ALLOWED",
      );
      return;
    }

    const sessionId = getSessionIdHeader(request);
    if (!sessionId) {
      sendJsonRpcError(
        reply,
        400,
        -32000,
        "Missing Mcp-Session-Id header",
        "INVALID_REQUEST",
      );
      return;
    }

    await handleExistingSession(request, reply, sessionId);
  });

  fastify.delete("/mcp", async (request, reply) => {
    const authenticated = await authenticateMcpRequest(request, reply);
    if (!authenticated || !request.authUser) return;

    if (stateless) {
      reply.header("Allow", "POST");
      sendJsonRpcError(
        reply,
        405,
        -32000,
        "Stateless MCP server does not hold persistent sessions",
        "METHOD_NOT_ALLOWED",
      );
      return;
    }

    const sessionId = getSessionIdHeader(request);
    if (!sessionId) {
      sendJsonRpcError(
        reply,
        400,
        -32000,
        "Missing Mcp-Session-Id header",
        "INVALID_REQUEST",
      );
      return;
    }

    const session = sessionManager.get(sessionId);
    if (!session) {
      sendJsonRpcError(
        reply,
        404,
        -32000,
        "MCP session not found or expired",
        "SESSION_NOT_FOUND",
      );
      return;
    }
    if (session.userId !== request.authUser.id) {
      sendJsonRpcError(
        reply,
        403,
        -32003,
        "Forbidden: MCP session belongs to another principal",
        "CROSS_USER_SESSION_FORBIDDEN",
      );
      return;
    }

    reply.hijack();
    await session.transport.handleRequest(request.raw, reply.raw);
    await sessionManager.closeSession(sessionId, "client_terminated");
  });

  // Explicitly reject unsupported HTTP methods on /mcp with 405.
  for (const method of ["PUT", "PATCH"] as const) {
    fastify.route({
      method,
      url: "/mcp",
      handler: async (_request, reply) => {
        reply.header("Allow", "GET, POST, DELETE");
        sendJsonRpcError(
          reply,
          405,
          -32000,
          `Method ${method} not allowed on /mcp`,
          "METHOD_NOT_ALLOWED",
        );
      },
    });
  }
};
