import type { FastifyReply, FastifyRequest } from "fastify";
import { UnauthorizedError } from "../../../shared/errors/app-error.js";

function sendJsonRpcUnauthorized(
  reply: FastifyReply,
  message: string,
  code: string,
): void {
  reply.status(401).send({
    jsonrpc: "2.0",
    error: {
      code: -32001,
      message,
      data: { code },
    },
    id: null,
  });
}

/**
 * Verifies the Bearer JWT on EVERY /mcp request (POST, GET, DELETE),
 * accepting both normal user access tokens and isolated tokens from POST /api/eval/token.
 */
export async function authenticateMcpRequest(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<boolean> {
  const header = request.headers.authorization;
  if (!header) {
    sendJsonRpcUnauthorized(
      reply,
      "Missing Authorization Bearer token",
      "AUTHENTICATION_REQUIRED",
    );
    return false;
  }

  const parts = header.split(" ");
  if (parts.length !== 2 || parts[0]?.toLowerCase() !== "bearer" || !parts[1]) {
    sendJsonRpcUnauthorized(
      reply,
      "Malformed Authorization Bearer header",
      "INVALID_ACCESS_TOKEN",
    );
    return false;
  }

  try {
    const payload = await request.server.tokenService.verifyAccessToken(
      parts[1],
    );
    const user = await request.server.authRepository.findUserById(payload.sub);
    if (!user || !user.isActive) {
      sendJsonRpcUnauthorized(
        reply,
        "Account is invalid or inactive",
        "INVALID_ACCESS_TOKEN",
      );
      return false;
    }

    request.authUser = {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      managedRestaurantId: user.managedRestaurantId ?? null,
      isEvaluationUser: user.isEvaluationUser,
      isActive: user.isActive,
    };
    return true;
  } catch (err) {
    const code =
      err instanceof UnauthorizedError && err.code === "TOKEN_EXPIRED"
        ? "INVALID_ACCESS_TOKEN"
        : "INVALID_ACCESS_TOKEN";
    sendJsonRpcUnauthorized(
      reply,
      err instanceof UnauthorizedError ? err.message : "Invalid access token",
      code,
    );
    return false;
  }
}
