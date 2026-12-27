import { randomUUID } from "node:crypto";
import {
  type AddressLabel,
  Prisma,
  type PrismaClient,
} from "@twiggy-genie/database";
import { decimalToNumber } from "../../shared/utils/validation.js";
import type {
  CreateAddressInput,
  UpdateAddressInput,
} from "./addresses.schemas.js";

export interface AddressEntity {
  id: string;
  userId: string;
  label: AddressLabel;
  recipientName: string;
  phoneNumber: string;
  addressLine1: string;
  addressLine2: string | null;
  landmark: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  latitude: number | null;
  longitude: number | null;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface SafeAddress {
  id: string;
  userId: string;
  label: AddressLabel;
  recipientName: string;
  phoneNumber: string;
  addressLine1: string;
  addressLine2: string | null;
  landmark: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  latitude: number | null;
  longitude: number | null;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AddressesRepository {
  listByUserId(userId: string): Promise<AddressEntity[]>;
  findByIdAndUserId(id: string, userId: string): Promise<AddressEntity | null>;
  createForUser(userId: string, input: CreateAddressInput): Promise<AddressEntity>;
  updateForUser(
    id: string,
    userId: string,
    input: UpdateAddressInput,
  ): Promise<AddressEntity | null>;
  deleteForUser(id: string, userId: string): Promise<boolean>;
  setDefaultForUser(id: string, userId: string): Promise<AddressEntity | null>;
}

function mapAddress(row: {
  id: string;
  userId: string;
  label: AddressLabel;
  recipientName: string;
  phoneNumber: string;
  addressLine1: string;
  addressLine2: string | null;
  landmark: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  latitude: Prisma.Decimal | null;
  longitude: Prisma.Decimal | null;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}): AddressEntity {
  return {
    id: row.id,
    userId: row.userId,
    label: row.label,
    recipientName: row.recipientName,
    phoneNumber: row.phoneNumber,
    addressLine1: row.addressLine1,
    addressLine2: row.addressLine2,
    landmark: row.landmark,
    city: row.city,
    state: row.state,
    postalCode: row.postalCode,
    country: row.country,
    latitude: decimalToNumber(row.latitude),
    longitude: decimalToNumber(row.longitude),
    isDefault: row.isDefault,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class PrismaAddressesRepository implements AddressesRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async listByUserId(userId: string): Promise<AddressEntity[]> {
    const rows = await this.prisma.address.findMany({
      where: { userId },
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
    });
    return rows.map(mapAddress);
  }

  async findByIdAndUserId(
    id: string,
    userId: string,
  ): Promise<AddressEntity | null> {
    const row = await this.prisma.address.findFirst({
      where: { id, userId },
    });
    return row ? mapAddress(row) : null;
  }

  async createForUser(
    userId: string,
    input: CreateAddressInput,
  ): Promise<AddressEntity> {
    const row = await this.prisma.$transaction(async (tx) => {
      // Lock the owning user row to serialize default-address updates per user.
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;

      const existingCount = await tx.address.count({ where: { userId } });
      const shouldBeDefault = input.isDefault === true || existingCount === 0;

      if (shouldBeDefault) {
        await tx.address.updateMany({
          where: { userId, isDefault: true },
          data: { isDefault: false },
        });
      }

      return tx.address.create({
        data: {
          id: randomUUID(),
          userId,
          label: input.label,
          recipientName: input.recipientName,
          phoneNumber: input.phoneNumber,
          addressLine1: input.addressLine1,
          addressLine2: input.addressLine2 ?? null,
          landmark: input.landmark ?? null,
          city: input.city,
          state: input.state,
          postalCode: input.postalCode,
          country: input.country,
          latitude:
            input.latitude !== null && input.latitude !== undefined
              ? new Prisma.Decimal(input.latitude.toFixed(7))
              : null,
          longitude:
            input.longitude !== null && input.longitude !== undefined
              ? new Prisma.Decimal(input.longitude.toFixed(7))
              : null,
          isDefault: shouldBeDefault,
        },
      });
    });

    return mapAddress(row);
  }

  async updateForUser(
    id: string,
    userId: string,
    input: UpdateAddressInput,
  ): Promise<AddressEntity | null> {
    const row = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;

      const existing = await tx.address.findFirst({ where: { id, userId } });
      if (!existing) return null;

      if (input.isDefault === true) {
        await tx.address.updateMany({
          where: { userId, isDefault: true, id: { not: id } },
          data: { isDefault: false },
        });
      }

      const data: Prisma.AddressUpdateInput = {};
      if (input.label !== undefined) data.label = input.label;
      if (input.recipientName !== undefined) {
        data.recipientName = input.recipientName;
      }
      if (input.phoneNumber !== undefined) data.phoneNumber = input.phoneNumber;
      if (input.addressLine1 !== undefined) data.addressLine1 = input.addressLine1;
      if (input.addressLine2 !== undefined) data.addressLine2 = input.addressLine2;
      if (input.landmark !== undefined) data.landmark = input.landmark;
      if (input.city !== undefined) data.city = input.city;
      if (input.state !== undefined) data.state = input.state;
      if (input.postalCode !== undefined) data.postalCode = input.postalCode;
      if (input.country !== undefined) data.country = input.country;
      if (input.latitude !== undefined) {
        data.latitude =
          input.latitude === null
            ? null
            : new Prisma.Decimal(input.latitude.toFixed(7));
      }
      if (input.longitude !== undefined) {
        data.longitude =
          input.longitude === null
            ? null
            : new Prisma.Decimal(input.longitude.toFixed(7));
      }
      if (input.isDefault !== undefined) data.isDefault = input.isDefault;

      return tx.address.update({
        where: { id: existing.id },
        data,
      });
    });

    return row ? mapAddress(row) : null;
  }

  async deleteForUser(id: string, userId: string): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;

      const existing = await tx.address.findFirst({ where: { id, userId } });
      if (!existing) return false;

      await tx.address.delete({ where: { id: existing.id } });

      // Promote most recent remaining address if the default was deleted.
      if (existing.isDefault) {
        const replacement = await tx.address.findFirst({
          where: { userId },
          orderBy: { createdAt: "desc" },
        });
        if (replacement) {
          await tx.address.update({
            where: { id: replacement.id },
            data: { isDefault: true },
          });
        }
      }

      return true;
    });
  }

  async setDefaultForUser(
    id: string,
    userId: string,
  ): Promise<AddressEntity | null> {
    const row = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;

      const existing = await tx.address.findFirst({ where: { id, userId } });
      if (!existing) return null;

      await tx.address.updateMany({
        where: { userId, isDefault: true, id: { not: id } },
        data: { isDefault: false },
      });

      return tx.address.update({
        where: { id: existing.id },
        data: { isDefault: true },
      });
    });

    return row ? mapAddress(row) : null;
  }
}
