import { randomUUID } from "node:crypto";
import {
  Diet,
  Prisma,
  type PrismaClient,
  type UserRole,
} from "@twiggy-genie/database";
import {
  decimalToNumber,
  toAllergenArray,
} from "../../shared/utils/validation.js";
import type {
  ProfileEntity,
  RefreshTokenEntity,
  UserEntity,
  UserWithProfileEntity,
} from "./auth.types.js";

export interface CreateUserWithProfileInput {
  email: string;
  passwordHash: string;
  fullName: string;
  phoneNumber?: string | null;
  role?: UserRole;
  emailVerified?: boolean;
  isEvaluationUser?: boolean;
  profile?: {
    diet?: Diet;
    allergens?: string[];
    preferredCity?: string | null;
    budget?: number | null;
    spicePreference?: number | null;
  };
}

export interface CreateRefreshTokenInput {
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  userAgent?: string | null;
  ipAddress?: string | null;
}

export interface AuthRepository {
  findUserByEmail(email: string): Promise<UserWithProfileEntity | null>;
  findUserById(id: string): Promise<UserEntity | null>;
  findUserWithProfileById(id: string): Promise<UserWithProfileEntity | null>;
  createUserWithProfile(
    input: CreateUserWithProfileInput,
  ): Promise<UserWithProfileEntity>;
  updateLastLogin(userId: string, when: Date): Promise<UserWithProfileEntity>;
  createRefreshToken(input: CreateRefreshTokenInput): Promise<RefreshTokenEntity>;
  findRefreshTokenByHash(tokenHash: string): Promise<RefreshTokenEntity | null>;
  /**
   * Atomically revokes an active refresh token and inserts its replacement.
   * Returns "rotated" on success, "reused" if the token was already revoked
   * (in which case all active sessions for the user are revoked), or "not_found".
   */
  rotateRefreshTokenAtomic(params: {
    oldTokenHash: string;
    newToken: CreateRefreshTokenInput;
    now: Date;
  }): Promise<"rotated" | "reused" | "not_found" | "expired">;
  revokeRefreshTokenByHash(tokenHash: string, now: Date): Promise<boolean>;
  revokeAllUserRefreshTokens(userId: string, now: Date): Promise<number>;
}

function mapProfile(row: {
  id: string;
  userId: string;
  diet: Diet;
  allergens: Prisma.JsonValue;
  preferredCity: string | null;
  budget: Prisma.Decimal | null;
  spicePreference: number | null;
  createdAt: Date;
  updatedAt: Date;
}): ProfileEntity {
  return {
    id: row.id,
    userId: row.userId,
    diet: row.diet,
    allergens: toAllergenArray(row.allergens),
    preferredCity: row.preferredCity,
    budget: decimalToNumber(row.budget),
    spicePreference: row.spicePreference,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function mapUserWithProfile(row: {
  id: string;
  email: string;
  passwordHash: string;
  fullName: string;
  phoneNumber: string | null;
  role: UserRole;
  isActive: boolean;
  emailVerified: boolean;
  isEvaluationUser: boolean;
  managedRestaurantId: string | null;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  profile: {
    id: string;
    userId: string;
    diet: Diet;
    allergens: Prisma.JsonValue;
    preferredCity: string | null;
    budget: Prisma.Decimal | null;
    spicePreference: number | null;
    createdAt: Date;
    updatedAt: Date;
  } | null;
}): UserWithProfileEntity {
  return {
    id: row.id,
    email: row.email,
    passwordHash: row.passwordHash,
    fullName: row.fullName,
    phoneNumber: row.phoneNumber,
    role: row.role,
    isActive: row.isActive,
    emailVerified: row.emailVerified,
    isEvaluationUser: row.isEvaluationUser,
    managedRestaurantId: row.managedRestaurantId ?? null,
    lastLoginAt: row.lastLoginAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    profile: row.profile ? mapProfile(row.profile) : null,
  };
}

export class PrismaAuthRepository implements AuthRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findUserByEmail(email: string): Promise<UserWithProfileEntity | null> {
    const row = await this.prisma.user.findUnique({
      where: { email },
      include: { profile: true },
    });
    return row ? mapUserWithProfile(row) : null;
  }

  async findUserById(id: string): Promise<UserEntity | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  async findUserWithProfileById(
    id: string,
  ): Promise<UserWithProfileEntity | null> {
    const row = await this.prisma.user.findUnique({
      where: { id },
      include: { profile: true },
    });
    return row ? mapUserWithProfile(row) : null;
  }

  async createUserWithProfile(
    input: CreateUserWithProfileInput,
  ): Promise<UserWithProfileEntity> {
    const userId = randomUUID();
    const profileId = randomUUID();
    const profileData = input.profile ?? {};

    const created = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          id: userId,
          email: input.email,
          passwordHash: input.passwordHash,
          fullName: input.fullName,
          phoneNumber: input.phoneNumber ?? null,
          role: input.role ?? "USER",
          isActive: true,
          emailVerified: input.emailVerified ?? false,
          isEvaluationUser: input.isEvaluationUser ?? false,
          profile: {
            create: {
              id: profileId,
              diet: profileData.diet ?? Diet.VEG,
              allergens: profileData.allergens ?? [],
              preferredCity: profileData.preferredCity ?? null,
              budget:
                profileData.budget !== null && profileData.budget !== undefined
                  ? new Prisma.Decimal(profileData.budget.toFixed(2))
                  : null,
              spicePreference: profileData.spicePreference ?? null,
            },
          },
        },
        include: { profile: true },
      });
      return user;
    });

    return mapUserWithProfile(created);
  }

  async updateLastLogin(
    userId: string,
    when: Date,
  ): Promise<UserWithProfileEntity> {
    const row = await this.prisma.user.update({
      where: { id: userId },
      data: { lastLoginAt: when },
      include: { profile: true },
    });
    return mapUserWithProfile(row);
  }

  async createRefreshToken(
    input: CreateRefreshTokenInput,
  ): Promise<RefreshTokenEntity> {
    return this.prisma.refreshToken.create({
      data: {
        id: randomUUID(),
        userId: input.userId,
        tokenHash: input.tokenHash,
        expiresAt: input.expiresAt,
        userAgent: input.userAgent ?? null,
        ipAddress: input.ipAddress ?? null,
      },
    });
  }

  async findRefreshTokenByHash(
    tokenHash: string,
  ): Promise<RefreshTokenEntity | null> {
    return this.prisma.refreshToken.findUnique({ where: { tokenHash } });
  }

  async rotateRefreshTokenAtomic(params: {
    oldTokenHash: string;
    newToken: CreateRefreshTokenInput;
    now: Date;
  }): Promise<"rotated" | "reused" | "not_found" | "expired"> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.refreshToken.findUnique({
        where: { tokenHash: params.oldTokenHash },
      });
      if (!existing) {
        return "not_found";
      }

      if (existing.revokedAt !== null) {
        // Reuse detected — revoke all active sessions for this user.
        await tx.refreshToken.updateMany({
          where: { userId: existing.userId, revokedAt: null },
          data: { revokedAt: params.now },
        });
        return "reused";
      }

      if (existing.expiresAt <= params.now) {
        await tx.refreshToken.updateMany({
          where: { id: existing.id, revokedAt: null },
          data: { revokedAt: params.now },
        });
        return "expired";
      }

      // Atomic CAS update prevents concurrent double-rotation.
      const updated = await tx.refreshToken.updateMany({
        where: { id: existing.id, revokedAt: null },
        data: {
          revokedAt: params.now,
          replacedByTokenHash: params.newToken.tokenHash,
        },
      });

      if (updated.count !== 1) {
        await tx.refreshToken.updateMany({
          where: { userId: existing.userId, revokedAt: null },
          data: { revokedAt: params.now },
        });
        return "reused";
      }

      await tx.refreshToken.create({
        data: {
          id: randomUUID(),
          userId: params.newToken.userId,
          tokenHash: params.newToken.tokenHash,
          expiresAt: params.newToken.expiresAt,
          userAgent: params.newToken.userAgent ?? null,
          ipAddress: params.newToken.ipAddress ?? null,
        },
      });

      return "rotated";
    });
  }

  async revokeRefreshTokenByHash(
    tokenHash: string,
    now: Date,
  ): Promise<boolean> {
    const res = await this.prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: now },
    });
    return res.count > 0;
  }

  async revokeAllUserRefreshTokens(userId: string, now: Date): Promise<number> {
    const res = await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: now },
    });
    return res.count;
  }
}
