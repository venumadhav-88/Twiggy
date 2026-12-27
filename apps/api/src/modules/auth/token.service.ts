import { createHash, randomUUID } from "node:crypto";
import { jwtVerify, SignJWT, errors as joseErrors } from "jose";
import type { UserRole } from "@twiggy-genie/database";
import type { AppConfig } from "../../config/env.js";
import { UnauthorizedError } from "../../shared/errors/app-error.js";
import { parseDurationToMs } from "../../shared/utils/validation.js";
import type {
  AccessTokenPayload,
  RefreshTokenPayload,
} from "./auth.types.js";

export interface IssuedToken {
  token: string;
  jti: string;
  expiresAt: Date;
}

export class TokenService {
  private readonly accessSecret: Uint8Array;
  private readonly refreshSecret: Uint8Array;
  private readonly issuer: string;
  private readonly audience: string;
  private readonly accessExpiresIn: string;
  private readonly refreshExpiresIn: string;

  constructor(config: AppConfig["jwt"]) {
    this.accessSecret = new TextEncoder().encode(config.accessSecret);
    this.refreshSecret = new TextEncoder().encode(config.refreshSecret);
    this.issuer = config.issuer;
    this.audience = config.audience;
    this.accessExpiresIn = config.accessExpiresIn;
    this.refreshExpiresIn = config.refreshExpiresIn;
  }

  getAccessExpiresIn(): string {
    return this.accessExpiresIn;
  }

  hashRefreshToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }

  async signAccessToken(params: {
    userId: string;
    role: UserRole;
    isEvaluationUser: boolean;
  }): Promise<IssuedToken> {
    const jti = randomUUID();
    const expiresAt = new Date(
      Date.now() + parseDurationToMs(this.accessExpiresIn),
    );
    const token = await new SignJWT({
      role: params.role,
      isEval: params.isEvaluationUser,
      type: "access",
    })
      .setProtectedHeader({ alg: "HS256", typ: "JWT" })
      .setSubject(params.userId)
      .setIssuer(this.issuer)
      .setAudience(this.audience)
      .setJti(jti)
      .setIssuedAt()
      .setExpirationTime(this.accessExpiresIn)
      .sign(this.accessSecret);

    return { token, jti, expiresAt };
  }

  async signRefreshToken(userId: string): Promise<IssuedToken> {
    const jti = randomUUID();
    const expiresAt = new Date(
      Date.now() + parseDurationToMs(this.refreshExpiresIn),
    );
    const token = await new SignJWT({
      type: "refresh",
    })
      .setProtectedHeader({ alg: "HS256", typ: "JWT" })
      .setSubject(userId)
      .setIssuer(this.issuer)
      .setAudience(this.audience)
      .setJti(jti)
      .setIssuedAt()
      .setExpirationTime(this.refreshExpiresIn)
      .sign(this.refreshSecret);

    return { token, jti, expiresAt };
  }

  async verifyAccessToken(token: string): Promise<AccessTokenPayload> {
    try {
      const { payload } = await jwtVerify(token, this.accessSecret, {
        issuer: this.issuer,
        audience: this.audience,
        algorithms: ["HS256"],
      });

      if (
        payload.type !== "access" ||
        typeof payload.sub !== "string" ||
        (payload.role !== "USER" &&
          payload.role !== "RESTAURANT" &&
          payload.role !== "ADMIN") ||
        typeof payload.isEval !== "boolean" ||
        typeof payload.jti !== "string"
      ) {
        throw new UnauthorizedError("Invalid access token payload", "TOKEN_INVALID");
      }

      return {
        sub: payload.sub,
        role: payload.role,
        isEval: payload.isEval,
        type: "access",
        jti: payload.jti,
      };
    } catch (err) {
      if (err instanceof UnauthorizedError) throw err;
      if (err instanceof joseErrors.JWTExpired) {
        throw new UnauthorizedError("Access token has expired", "TOKEN_EXPIRED");
      }
      throw new UnauthorizedError("Invalid access token", "TOKEN_INVALID");
    }
  }

  async verifyRefreshToken(token: string): Promise<RefreshTokenPayload> {
    try {
      const { payload } = await jwtVerify(token, this.refreshSecret, {
        issuer: this.issuer,
        audience: this.audience,
        algorithms: ["HS256"],
      });

      if (
        payload.type !== "refresh" ||
        typeof payload.sub !== "string" ||
        typeof payload.jti !== "string"
      ) {
        throw new UnauthorizedError("Invalid refresh token payload", "TOKEN_INVALID");
      }

      return {
        sub: payload.sub,
        type: "refresh",
        jti: payload.jti,
      };
    } catch (err) {
      if (err instanceof UnauthorizedError) throw err;
      if (err instanceof joseErrors.JWTExpired) {
        throw new UnauthorizedError("Refresh token has expired", "TOKEN_EXPIRED");
      }
      throw new UnauthorizedError("Invalid refresh token", "TOKEN_INVALID");
    }
  }
}
