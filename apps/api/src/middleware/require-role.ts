import type { FastifyReply, FastifyRequest } from "fastify";
import type { UserRole } from "@twiggy-genie/database";
import {
  ForbiddenError,
  UnauthorizedError,
} from "../shared/errors/app-error.js";

/**
 * Enforces server-side RBAC after `authenticate`.
 * Always returns 403 Forbidden for authenticated users lacking the required role.
 */
export function requireRole(...allowedRoles: UserRole[]) {
  return async (
    request: FastifyRequest,
    _reply: FastifyReply,
  ): Promise<void> => {
    if (!request.authUser) {
      throw new UnauthorizedError("Authentication required");
    }
    if (!allowedRoles.includes(request.authUser.role)) {
      throw new ForbiddenError(
        `Access denied. Requires role: ${allowedRoles.join(" or ")}.`,
      );
    }
  };
}
