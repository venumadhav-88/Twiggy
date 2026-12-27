import { randomUUID } from "node:crypto";
import { CartStatus, Prisma, type PrismaClient, type VegType } from "@twiggy-genie/database";
import { ConflictError } from "../../shared/errors/app-error.js";
import { toAllergenArray } from "../../shared/utils/validation.js";
import type { CartItemRecord, CartRecord } from "./cart.types.js";

export interface CartDishLookup {
  id: string;
  restaurantId: string;
  name: string;
  vegType: VegType;
  jainFriendly: boolean;
  spiceLevel: number;
  allergens: unknown;
  price: string;
  prepMinutes: number;
  rating: string;
  restaurant: {
    id: string;
    name: string;
    city: string;
    cuisine: string;
    isOpen: boolean;
  };
}

export interface AddOrIncrementCartItemResult {
  cart: CartRecord;
  itemId: string;
  createdNewCart: boolean;
}

export interface CartRepository {
  getActiveCartByUserId(userId: string): Promise<CartRecord | null>;
  findDishForCart(dishId: string): Promise<CartDishLookup | null>;
  findCartItemOwnedByUser(
    itemId: string,
    userId: string,
  ): Promise<{ item: CartItemRecord; cart: CartRecord } | null>;
  addItemTransactional(params: {
    userId: string;
    dish: CartDishLookup;
    quantity: number;
  }): Promise<AddOrIncrementCartItemResult>;
  updateItemQuantityOwned(params: {
    itemId: string;
    userId: string;
    quantity: number;
    latestUnitPrice: string;
  }): Promise<CartRecord | null>;
  removeItemOwned(itemId: string, userId: string): Promise<CartRecord | "empty" | null>;
  clearActiveCart(userId: string): Promise<boolean>;
  replaceRestaurantTransactional(params: {
    userId: string;
    dish: CartDishLookup;
    quantity: number;
  }): Promise<{ cart: CartRecord; removedItemsCount: number; previousRestaurantId: string | null }>;
}

const cartInclude = {
  restaurant: {
    select: {
      id: true,
      name: true,
      city: true,
      cuisine: true,
      isOpen: true,
    },
  },
  items: {
    orderBy: { createdAt: "asc" as const },
    include: {
      dish: {
        select: {
          id: true,
          name: true,
          vegType: true,
          jainFriendly: true,
          spiceLevel: true,
          allergens: true,
          prepMinutes: true,
          rating: true,
        },
      },
    },
  },
} satisfies Prisma.CartInclude;

type PrismaCartWithRelations = Prisma.CartGetPayload<{
  include: typeof cartInclude;
}>;

function mapCart(row: PrismaCartWithRelations): CartRecord {
  return {
    id: row.id,
    userId: row.userId,
    restaurantId: row.restaurantId,
    status: row.status,
    restaurant: { ...row.restaurant },
    items: row.items.map((item) => ({
      id: item.id,
      cartId: item.cartId,
      dishId: item.dishId,
      quantity: item.quantity,
      unitPrice: item.unitPrice.toFixed(2),
      dish: {
        id: item.dish.id,
        name: item.dish.name,
        vegType: item.dish.vegType,
        jainFriendly: item.dish.jainFriendly,
        spiceLevel: item.dish.spiceLevel,
        allergens: toAllergenArray(item.dish.allergens),
        prepMinutes: item.dish.prepMinutes,
        rating: item.dish.rating.toFixed(2),
      },
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
    })),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function isTransientConflict(err: unknown): boolean {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    // P2034 = write conflict/deadlock, P2002 = unique race on active cart/cart_item
    return err.code === "P2034";
  }
  const message = err instanceof Error ? err.message : String(err);
  return /Deadlock found|Lock wait timeout/i.test(message);
}

async function withTransientRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let attempt = 0;
  for (;;) {
    try {
      return await fn();
    } catch (err) {
      if (attempt < maxRetries && isTransientConflict(err)) {
        attempt += 1;
        continue;
      }
      throw err;
    }
  }
}

export class PrismaCartRepository implements CartRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async getActiveCartByUserId(userId: string): Promise<CartRecord | null> {
    const row = await this.prisma.cart.findFirst({
      where: { userId, status: CartStatus.ACTIVE },
      include: cartInclude,
    });
    return row ? mapCart(row) : null;
  }

  async findDishForCart(dishId: string): Promise<CartDishLookup | null> {
    const row = await this.prisma.dish.findUnique({
      where: { id: dishId },
      select: {
        id: true,
        restaurantId: true,
        name: true,
        vegType: true,
        jainFriendly: true,
        spiceLevel: true,
        allergens: true,
        price: true,
        prepMinutes: true,
        rating: true,
        restaurant: {
          select: {
            id: true,
            name: true,
            city: true,
            cuisine: true,
            isOpen: true,
          },
        },
      },
    });
    if (!row) return null;

    return {
      id: row.id,
      restaurantId: row.restaurantId,
      name: row.name,
      vegType: row.vegType,
      jainFriendly: row.jainFriendly,
      spiceLevel: row.spiceLevel,
      allergens: row.allergens,
      price: row.price.toFixed(2),
      prepMinutes: row.prepMinutes,
      rating: row.rating.toFixed(2),
      restaurant: { ...row.restaurant },
    };
  }

  async findCartItemOwnedByUser(
    itemId: string,
    userId: string,
  ): Promise<{ item: CartItemRecord; cart: CartRecord } | null> {
    const row = await this.prisma.cartItem.findFirst({
      where: {
        id: itemId,
        cart: {
          userId,
          status: CartStatus.ACTIVE,
        },
      },
      include: {
        cart: {
          include: cartInclude,
        },
      },
    });
    if (!row) return null;
    const cart = mapCart(row.cart);
    const item = cart.items.find((i) => i.id === itemId);
    if (!item) return null;
    return { item, cart };
  }

  async addItemTransactional(params: {
    userId: string;
    dish: CartDishLookup;
    quantity: number;
  }): Promise<AddOrIncrementCartItemResult> {
    const { userId, dish, quantity } = params;
    return withTransientRetry(() =>
      this.prisma.$transaction(async (tx) => {
        // Serialize concurrent cart operations per user at the row level.
        await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;

        let cart = await tx.cart.findFirst({
          where: { userId, status: CartStatus.ACTIVE },
          include: { items: true },
        });
        let createdNewCart = false;

        if (!cart) {
          cart = await tx.cart.create({
            data: {
              id: randomUUID(),
              userId,
              activeUserId: userId,
              restaurantId: dish.restaurantId,
              status: CartStatus.ACTIVE,
            },
            include: { items: true },
          });
          createdNewCart = true;
        } else if (cart.restaurantId !== dish.restaurantId) {
          throw new ConflictError(
            "Your cart currently contains items from another restaurant. Clear the cart or explicitly replace the restaurant first.",
            "CART_RESTAURANT_CONFLICT",
            {
              currentRestaurantId: cart.restaurantId,
              requestedRestaurantId: dish.restaurantId,
              currentItemCount: cart.items.reduce((sum, i) => sum + i.quantity, 0),
              replaceEndpoint: "POST /api/cart/replace-restaurant",
            },
          );
        }

        const existingItem = cart.items.find((i) => i.dishId === dish.id);
        let itemId: string;
        if (existingItem) {
          const nextQty = existingItem.quantity + quantity;
          if (nextQty > 99) {
            throw new ConflictError(
              "Combined item quantity cannot exceed 99.",
              "CART_ITEM_QUANTITY_LIMIT",
            );
          }
          const updatedItem = await tx.cartItem.update({
            where: { id: existingItem.id },
            data: {
              quantity: nextQty,
              unitPrice: new Prisma.Decimal(dish.price),
            },
          });
          itemId = updatedItem.id;
        } else {
          const createdItem = await tx.cartItem.create({
            data: {
              id: randomUUID(),
              cartId: cart.id,
              dishId: dish.id,
              quantity,
              unitPrice: new Prisma.Decimal(dish.price),
            },
          });
          itemId = createdItem.id;
        }

        const refreshed = await tx.cart.findUniqueOrThrow({
          where: { id: cart.id },
          include: cartInclude,
        });

        return {
          cart: mapCart(refreshed),
          itemId,
          createdNewCart,
        };
      }),
    );
  }

  async updateItemQuantityOwned(params: {
    itemId: string;
    userId: string;
    quantity: number;
    latestUnitPrice: string;
  }): Promise<CartRecord | null> {
    const { itemId, userId, quantity, latestUnitPrice } = params;
    return withTransientRetry(() =>
      this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;

        const existing = await tx.cartItem.findFirst({
          where: {
            id: itemId,
            cart: { userId, status: CartStatus.ACTIVE },
          },
          select: { id: true, cartId: true },
        });
        if (!existing) return null;

        await tx.cartItem.update({
          where: { id: existing.id },
          data: {
            quantity,
            unitPrice: new Prisma.Decimal(latestUnitPrice),
          },
        });

        const refreshed = await tx.cart.findUniqueOrThrow({
          where: { id: existing.cartId },
          include: cartInclude,
        });
        return mapCart(refreshed);
      }),
    );
  }

  async removeItemOwned(
    itemId: string,
    userId: string,
  ): Promise<CartRecord | "empty" | null> {
    return withTransientRetry(() =>
      this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;

        const existing = await tx.cartItem.findFirst({
          where: {
            id: itemId,
            cart: { userId, status: CartStatus.ACTIVE },
          },
          select: { id: true, cartId: true },
        });
        if (!existing) return null;

        await tx.cartItem.delete({ where: { id: existing.id } });

        const remaining = await tx.cartItem.count({
          where: { cartId: existing.cartId },
        });
        if (remaining === 0) {
          await tx.cart.update({
            where: { id: existing.cartId },
            data: { status: CartStatus.ABANDONED, activeUserId: null },
          });
          return "empty";
        }

        const refreshed = await tx.cart.findUniqueOrThrow({
          where: { id: existing.cartId },
          include: cartInclude,
        });
        return mapCart(refreshed);
      }),
    );
  }

  async clearActiveCart(userId: string): Promise<boolean> {
    return withTransientRetry(() =>
      this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;

        const cart = await tx.cart.findFirst({
          where: { userId, status: CartStatus.ACTIVE },
          select: { id: true },
        });
        if (!cart) return false;

        await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
        await tx.cart.update({
          where: { id: cart.id },
          data: { status: CartStatus.ABANDONED, activeUserId: null },
        });
        return true;
      }),
    );
  }

  async replaceRestaurantTransactional(params: {
    userId: string;
    dish: CartDishLookup;
    quantity: number;
  }): Promise<{
    cart: CartRecord;
    removedItemsCount: number;
    previousRestaurantId: string | null;
  }> {
    const { userId, dish, quantity } = params;
    return withTransientRetry(() =>
      this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;

        const existingCart = await tx.cart.findFirst({
          where: { userId, status: CartStatus.ACTIVE },
          include: { items: true },
        });

        let removedItemsCount = 0;
        let previousRestaurantId: string | null = null;

        if (existingCart) {
          previousRestaurantId = existingCart.restaurantId;
          removedItemsCount = existingCart.items.reduce(
            (sum, i) => sum + i.quantity,
            0,
          );
          await tx.cartItem.deleteMany({ where: { cartId: existingCart.id } });
          await tx.cart.update({
            where: { id: existingCart.id },
            data: { status: CartStatus.ABANDONED, activeUserId: null },
          });
        }

        const newCart = await tx.cart.create({
          data: {
            id: randomUUID(),
            userId,
            activeUserId: userId,
            restaurantId: dish.restaurantId,
            status: CartStatus.ACTIVE,
            items: {
              create: {
                id: randomUUID(),
                dishId: dish.id,
                quantity,
                unitPrice: new Prisma.Decimal(dish.price),
              },
            },
          },
          include: cartInclude,
        });

        return {
          cart: mapCart(newCart),
          removedItemsCount,
          previousRestaurantId,
        };
      }),
    );
  }
}
