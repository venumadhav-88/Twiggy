import type { UserRole, Diet } from "@twiggy-genie/database";

export interface SafeProfile {
  id: string;
  userId: string;
  diet: Diet;
  allergens: string[];
  preferredCity: string | null;
  budget: number | null;
  spicePreference: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface SafeUser {
  id: string;
  email: string;
  fullName: string;
  phoneNumber: string | null;
  role: UserRole;
  isActive: boolean;
  emailVerified: boolean;
  isEvaluationUser: boolean;
  managedRestaurantId?: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SafeUserWithProfile extends SafeUser {
  profile: SafeProfile | null;
}

export interface AuthTokenPair {
  accessToken: string;
  refreshToken: string;
  tokenType: "Bearer";
  expiresIn: string;
}

export interface AuthResult {
  user: SafeUserWithProfile;
  tokens: AuthTokenPair;
}

export interface AccessTokenPayload {
  sub: string;
  role: UserRole;
  isEval: boolean;
  type: "access";
  jti: string;
}

export interface RefreshTokenPayload {
  sub: string;
  type: "refresh";
  jti: string;
}

export interface SessionContext {
  userAgent?: string | null;
  ipAddress?: string | null;
}

export interface UserEntity {
  id: string;
  email: string;
  passwordHash: string;
  fullName: string;
  phoneNumber: string | null;
  role: UserRole;
  isActive: boolean;
  emailVerified: boolean;
  isEvaluationUser: boolean;
  managedRestaurantId?: string | null;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProfileEntity {
  id: string;
  userId: string;
  diet: Diet;
  allergens: string[];
  preferredCity: string | null;
  budget: number | null;
  spicePreference: number | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface UserWithProfileEntity extends UserEntity {
  profile: ProfileEntity | null;
}

export interface RefreshTokenEntity {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
  replacedByTokenHash: string | null;
  createdAt: Date;
  userAgent: string | null;
  ipAddress: string | null;
}
