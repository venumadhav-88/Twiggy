import {
  ConflictError,
  NotFoundError,
  UnauthorizedError,
} from "../../shared/errors/app-error.js";
import type { AuthRepository } from "./auth.repository.js";
import type { LoginInput, RegisterInput } from "./auth.schemas.js";
import type {
  AuthResult,
  AuthTokenPair,
  ProfileEntity,
  SafeProfile,
  SafeUserWithProfile,
  SessionContext,
  UserWithProfileEntity,
} from "./auth.types.js";
import type { PasswordService } from "./password.service.js";
import type { TokenService } from "./token.service.js";

const GENERIC_AUTH_FAILURE = "Invalid email or password";

export function toSafeProfile(profile: ProfileEntity): SafeProfile {
  return {
    id: profile.id,
    userId: profile.userId,
    diet: profile.diet,
    allergens: profile.allergens,
    preferredCity: profile.preferredCity,
    budget: profile.budget,
    spicePreference: profile.spicePreference,
    createdAt: profile.createdAt.toISOString(),
    updatedAt: profile.updatedAt.toISOString(),
  };
}

export function toSafeUserWithProfile(
  user: UserWithProfileEntity,
): SafeUserWithProfile {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    phoneNumber: user.phoneNumber,
    role: user.role,
    isActive: user.isActive,
    emailVerified: user.emailVerified,
    isEvaluationUser: user.isEvaluationUser,
    managedRestaurantId: user.managedRestaurantId ?? null,
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
    profile: user.profile ? toSafeProfile(user.profile) : null,
  };
}

export class AuthService {
  // Pre-computed dummy Argon2id hash prevents timing-based user enumeration on login.
  private dummyHashPromise: Promise<string> | null = null;

  constructor(
    private readonly authRepository: AuthRepository,
    private readonly passwordService: PasswordService,
    private readonly tokenService: TokenService,
  ) {}

  private getDummyHash(): Promise<string> {
    if (!this.dummyHashPromise) {
      this.dummyHashPromise = this.passwordService.hash(
        "DummyTimingEqualizer#2026!",
      );
    }
    return this.dummyHashPromise;
  }

  private async issueSessionTokens(
    user: UserWithProfileEntity,
    ctx: SessionContext,
  ): Promise<AuthTokenPair> {
    const access = await this.tokenService.signAccessToken({
      userId: user.id,
      role: user.role,
      isEvaluationUser: user.isEvaluationUser,
    });
    const refresh = await this.tokenService.signRefreshToken(user.id);
    const tokenHash = this.tokenService.hashRefreshToken(refresh.token);

    await this.authRepository.createRefreshToken({
      userId: user.id,
      tokenHash,
      expiresAt: refresh.expiresAt,
      userAgent: ctx.userAgent ?? null,
      ipAddress: ctx.ipAddress ?? null,
    });

    return {
      accessToken: access.token,
      refreshToken: refresh.token,
      tokenType: "Bearer",
      expiresIn: this.tokenService.getAccessExpiresIn(),
    };
  }

  async register(
    input: RegisterInput,
    ctx: SessionContext,
  ): Promise<AuthResult> {
    const existing = await this.authRepository.findUserByEmail(input.email);
    if (existing) {
      throw new ConflictError("An account with this email already exists");
    }

    const passwordHash = await this.passwordService.hash(input.password);
    const created = await this.authRepository.createUserWithProfile({
      email: input.email,
      passwordHash,
      fullName: input.fullName,
      phoneNumber: input.phoneNumber ?? null,
      role: "USER",
      emailVerified: false,
      isEvaluationUser: false,
    });

    const tokens = await this.issueSessionTokens(created, ctx);
    return {
      user: toSafeUserWithProfile(created),
      tokens,
    };
  }

  async login(input: LoginInput, ctx: SessionContext): Promise<AuthResult> {
    const user = await this.authRepository.findUserByEmail(input.email);
    if (!user) {
      const dummy = await this.getDummyHash();
      await this.passwordService.verify(dummy, input.password);
      throw new UnauthorizedError(GENERIC_AUTH_FAILURE, "INVALID_CREDENTIALS");
    }

    const validPassword = await this.passwordService.verify(
      user.passwordHash,
      input.password,
    );
    if (!validPassword) {
      throw new UnauthorizedError(GENERIC_AUTH_FAILURE, "INVALID_CREDENTIALS");
    }

    if (!user.isActive || user.isEvaluationUser) {
      throw new UnauthorizedError(GENERIC_AUTH_FAILURE, "INVALID_CREDENTIALS");
    }

    const updated = await this.authRepository.updateLastLogin(
      user.id,
      new Date(),
    );
    const tokens = await this.issueSessionTokens(updated, ctx);
    return {
      user: toSafeUserWithProfile(updated),
      tokens,
    };
  }

  async refresh(
    rawRefreshToken: string | undefined,
    ctx: SessionContext,
  ): Promise<AuthTokenPair> {
    if (!rawRefreshToken) {
      throw new UnauthorizedError("Refresh token is required", "TOKEN_MISSING");
    }

    const payload = await this.tokenService.verifyRefreshToken(rawRefreshToken);
    const user = await this.authRepository.findUserById(payload.sub);
    if (!user || !user.isActive || user.isEvaluationUser) {
      throw new UnauthorizedError("Account is invalid or inactive");
    }

    const oldTokenHash = this.tokenService.hashRefreshToken(rawRefreshToken);
    const newAccess = await this.tokenService.signAccessToken({
      userId: user.id,
      role: user.role,
      isEvaluationUser: user.isEvaluationUser,
    });
    const newRefresh = await this.tokenService.signRefreshToken(user.id);
    const newTokenHash = this.tokenService.hashRefreshToken(newRefresh.token);

    const outcome = await this.authRepository.rotateRefreshTokenAtomic({
      oldTokenHash,
      newToken: {
        userId: user.id,
        tokenHash: newTokenHash,
        expiresAt: newRefresh.expiresAt,
        userAgent: ctx.userAgent ?? null,
        ipAddress: ctx.ipAddress ?? null,
      },
      now: new Date(),
    });

    if (outcome === "reused") {
      throw new UnauthorizedError(
        "Refresh token reuse detected; session family revoked",
        "TOKEN_REUSED",
      );
    }
    if (outcome === "expired") {
      throw new UnauthorizedError("Refresh token has expired", "TOKEN_EXPIRED");
    }
    if (outcome !== "rotated") {
      throw new UnauthorizedError("Invalid refresh token session", "TOKEN_INVALID");
    }

    return {
      accessToken: newAccess.token,
      refreshToken: newRefresh.token,
      tokenType: "Bearer",
      expiresIn: this.tokenService.getAccessExpiresIn(),
    };
  }

  async logout(rawRefreshToken: string | undefined): Promise<{ success: true }> {
    if (rawRefreshToken) {
      const tokenHash = this.tokenService.hashRefreshToken(rawRefreshToken);
      await this.authRepository.revokeRefreshTokenByHash(tokenHash, new Date());
    }
    return { success: true };
  }

  async getCurrentUser(userId: string): Promise<SafeUserWithProfile> {
    const user = await this.authRepository.findUserWithProfileById(userId);
    if (!user || !user.isActive) {
      throw new NotFoundError("User account not found");
    }
    return toSafeUserWithProfile(user);
  }
}
