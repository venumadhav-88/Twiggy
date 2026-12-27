import type { FastifyReply, FastifyRequest } from "fastify";
import { UnauthorizedError } from "../shared/errors/app-error.js";

/**
 * Extracts and verifies the JWT Bearer token, then verifies that the backing
 * user exists and is still active. Reusable by all protected API and future MCP routes.
 */
export async function authenticate(
  request: FastifyRequest,
  _reply: FastifyReply,
): Promise<void> {
  const header = request.headers.authorization;
  if (!header) {
    throw new UnauthorizedError("Missing Authorization Bearer token");
  }

  const parts = header.split(" ");
  if (parts.length !== 2 || parts[0]?.toLowerCase() !== "bearer" || !parts[1]) {
    throw new UnauthorizedError("Malformed Authorization header");
  }

  const payload = await request.server.tokenService.verifyAccessToken(parts[1]);
  const user = await request.server.authRepository.findUserById(payload.sub);

  if (!user || !user.isActive) {
    throw new UnauthorizedError("Account is invalid or inactive");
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
}
