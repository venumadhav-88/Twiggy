import { randomUUID } from "node:crypto";
import { CartStatus, OrderStatus, Prisma, type PrismaClient } from "@twiggy-genie/database";
import {
  ConflictError,
  NotFoundError,
  UnprocessableEntityError,
} from "../../shared/errors/app-error.js";
import type { FoodSafetyService } from "../food-safety/food-safety.service.js";
import type { PricingService } from "../pricing/pricing.service.js";
import { toAllergenArray } from "../../shared/utils/validation.js";
import { generateOrderNumber } from "./confirmation-token.js";
import type {
  AddressSnapshot,
  CartSnapshot,
  ListOrdersFilter,
  OrderConfirmationRecord,
  OrderRecord,
  PricingSnapshot,
} from "./order.types.js";
import type { OrderLifecycleService } from "./services/order-lifecycle.service.js";

export interface CreateConfirmationInput {
  confirmationIdHash: string;
  userId: string;
  cartId: string;
  restaurantId: string;
  deliveryAddressId: string;
  pricingSnapshot: PricingSnapshot;
  cartSnapshot: CartSnapshot;
  addressSnapshot: AddressSnapshot;
  specialInstructions: string | null;
  estimatedDeliveryMinutes: number | null;
  requiresHighValueApproval: boolean;
  expiresAt: Date;
}

export interface PlaceOrderTransactionInput {
  confirmationIdHash: string;
  userId: string;
  now: Date;
  simulatorInitialTransitionAt: Date | null;
  foodSafetyService: FoodSafetyService;
  pricingService: PricingService;
}

export interface OrderRepository {
  createConfirmation(
    input: CreateConfirmationInput,
  ): Promise<OrderConfirmationRecord>;
  findConfirmationByHash(
    hash: string,
  ): Promise<OrderConfirmationRecord | null>;
  approveHighValueConfirmation(params: {
    confirmationIdHash: string;
    userId: string;
    now: Date;
  }): Promise<OrderConfirmationRecord>;
  placeOrderFromConfirmationAtomic(
    input: PlaceOrderTransactionInput,
  ): Promise<OrderRecord>;
  listOrdersByUser(
    userId: string,
    filter: ListOrdersFilter,
  ): Promise<{ items: OrderRecord[]; total: number }>;
  findOrderByIdForUser(
    orderId: string,
    userId: string,
  ): Promise<OrderRecord | null>;
  cancelOrderAtomic(params: {
    orderId: string;
    userId: string;
    reason: string;
    now: Date;
    lifecycleService: OrderLifecycleService;
  }): Promise<OrderRecord>;
  findOrdersDueForSimulation(
    now: Date,
    limit: number,
  ): Promise<
    Array<{
      id: string;
      status: OrderStatus;
      restaurantId: string;
      userId: string;
      orderNumber: string;
      restaurantName: string;
    }>
  >;
  isRestaurantOpen(restaurantId: string): Promise<boolean>;
  advanceOrderStatusAtomic(params: {
    orderId: string;
    expectedCurrentStatus: OrderStatus;
    nextStatus: OrderStatus;
    description: string;
    metadata?: Record<string, unknown>;
    now: Date;
    nextTransitionAt: Date | null;
  }): Promise<boolean>;
}

const orderInclude = {
  restaurant: {
    select: { id: true, name: true, city: true, cuisine: true },
  },
  items: {
    orderBy: { createdAt: "asc" as const },
  },
  statusHistory: {
    orderBy: { createdAt: "asc" as const },
  },
  cancellation: true,
} satisfies Prisma.OrderInclude;

type PrismaOrderFull = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

function mapOrder(row: PrismaOrderFull): OrderRecord {
  return {
    id: row.id,
    orderNumber: row.orderNumber,
    userId: row.userId,
    restaurantId: row.restaurantId,
    deliveryAddressId: row.deliveryAddressId,
    deliveryAddressSnapshot: row.deliveryAddressSnapshot as unknown as AddressSnapshot,
    confirmationId: row.confirmationId,
    status: row.status,
    subtotal: row.subtotal.toFixed(2),
    deliveryFee: row.deliveryFee.toFixed(2),
    platformFee: row.platformFee.toFixed(2),
    tax: row.tax.toFixed(2),
    discount: row.discount.toFixed(2),
    total: row.total.toFixed(2),
    currency: row.currency,
    specialInstructions: row.specialInstructions,
    estimatedDeliveryMinutes: row.estimatedDeliveryMinutes,
    simulatorNextTransitionAt: row.simulatorNextTransitionAt,
    placedAt: row.placedAt,
    acceptedAt: row.acceptedAt,
    preparingAt: row.preparingAt,
    outForDeliveryAt: row.outForDeliveryAt,
    deliveredAt: row.deliveredAt,
    cancelledAt: row.cancelledAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    restaurant: { ...row.restaurant },
    items: row.items.map((item) => ({
      id: item.id,
      orderId: item.orderId,
      dishId: item.dishId,
      dishNameSnapshot: item.dishNameSnapshot,
      quantity: item.quantity,
      unitPriceSnapshot: item.unitPriceSnapshot.toFixed(2),
      itemSubtotal: item.itemSubtotal.toFixed(2),
      createdAt: item.createdAt,
    })),
    statusHistory: row.statusHistory.map((h) => ({
      id: h.id,
      orderId: h.orderId,
      previousStatus: h.previousStatus,
      newStatus: h.newStatus,
      description: h.description,
      metadata:
        typeof h.metadata === "object" && h.metadata !== null && !Array.isArray(h.metadata)
          ? (h.metadata as Record<string, unknown>)
          : null,
      createdAt: h.createdAt,
    })),
    cancellation: row.cancellation
      ? {
          id: row.cancellation.id,
          orderId: row.cancellation.orderId,
          userId: row.cancellation.userId,
          reason: row.cancellation.reason,
          cancelledAt: row.cancellation.cancelledAt,
        }
      : null,
  };
}

function mapConfirmation(row: {
  id: string;
  confirmationIdHash: string;
  userId: string;
  cartId: string;
  restaurantId: string;
  deliveryAddressId: string;
  pricingSnapshot: Prisma.JsonValue;
  cartSnapshot: Prisma.JsonValue;
  addressSnapshot: Prisma.JsonValue;
  specialInstructions: string | null;
  estimatedDeliveryMinutes: number | null;
  requiresHighValueApproval: boolean;
  highValueApprovedAt: Date | null;
  expiresAt: Date;
  consumedAt: Date | null;
  revokedAt: Date | null;
  createdAt: Date;
}): OrderConfirmationRecord {
  return {
    id: row.id,
    confirmationIdHash: row.confirmationIdHash,
    userId: row.userId,
    cartId: row.cartId,
    restaurantId: row.restaurantId,
    deliveryAddressId: row.deliveryAddressId,
    pricingSnapshot: row.pricingSnapshot as unknown as PricingSnapshot,
    cartSnapshot: row.cartSnapshot as unknown as CartSnapshot,
    addressSnapshot: row.addressSnapshot as unknown as AddressSnapshot,
    specialInstructions: row.specialInstructions,
    estimatedDeliveryMinutes: row.estimatedDeliveryMinutes,
    requiresHighValueApproval: row.requiresHighValueApproval,
    highValueApprovedAt: row.highValueApprovedAt,
    expiresAt: row.expiresAt,
    consumedAt: row.consumedAt,
    revokedAt: row.revokedAt,
    createdAt: row.createdAt,
  };
}

export function buildAddressSnapshot(addr: {
  id: string;
  label: string;
  recipientName: string;
  phoneNumber: string;
  addressLine1: string;
  addressLine2: string | null;
  landmark: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  latitude: { toFixed(digits: number): string } | number | null;
  longitude: { toFixed(digits: number): string } | number | null;
}): AddressSnapshot {
  return {
    id: addr.id,
    label: addr.label,
    recipientName: addr.recipientName,
    phoneNumber: addr.phoneNumber,
    addressLine1: addr.addressLine1,
    addressLine2: addr.addressLine2,
    landmark: addr.landmark,
    city: addr.city,
    state: addr.state,
    postalCode: addr.postalCode,
    country: addr.country,
    latitude:
      addr.latitude === null
        ? null
        : typeof addr.latitude === "number"
          ? addr.latitude.toFixed(7)
          : addr.latitude.toFixed(7),
    longitude:
      addr.longitude === null
        ? null
        : typeof addr.longitude === "number"
          ? addr.longitude.toFixed(7)
          : addr.longitude.toFixed(7),
  };
}

export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(canonicalJson).join(",")}]`;
  }
  if (typeof value === "object" && value !== null) {
    const entries = Object.entries(value as Record<string, unknown>).sort(
      ([a], [b]) => a.localeCompare(b),
    );
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

export class PrismaOrderRepository implements OrderRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async createConfirmation(
    input: CreateConfirmationInput,
  ): Promise<OrderConfirmationRecord> {
    const row = await this.prisma.orderConfirmation.create({
      data: {
        id: randomUUID(),
        confirmationIdHash: input.confirmationIdHash,
        userId: input.userId,
        cartId: input.cartId,
        restaurantId: input.restaurantId,
        deliveryAddressId: input.deliveryAddressId,
        pricingSnapshot: input.pricingSnapshot as unknown as Prisma.InputJsonValue,
        cartSnapshot: input.cartSnapshot as unknown as Prisma.InputJsonValue,
        addressSnapshot: input.addressSnapshot as unknown as Prisma.InputJsonValue,
        specialInstructions: input.specialInstructions,
        estimatedDeliveryMinutes: input.estimatedDeliveryMinutes,
        requiresHighValueApproval: input.requiresHighValueApproval,
        expiresAt: input.expiresAt,
      },
    });
    return mapConfirmation(row);
  }

  async findConfirmationByHash(
    hash: string,
  ): Promise<OrderConfirmationRecord | null> {
    const row = await this.prisma.orderConfirmation.findUnique({
      where: { confirmationIdHash: hash },
    });
    return row ? mapConfirmation(row) : null;
  }

  async approveHighValueConfirmation(params: {
    confirmationIdHash: string;
    userId: string;
    now: Date;
  }): Promise<OrderConfirmationRecord> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM order_confirmations WHERE confirmation_id_hash = ${params.confirmationIdHash} FOR UPDATE`;

      const existing = await tx.orderConfirmation.findUnique({
        where: { confirmationIdHash: params.confirmationIdHash },
      });
      if (!existing || existing.userId !== params.userId) {
        throw new NotFoundError("Order confirmation not found");
      }
      if (existing.revokedAt !== null) {
        throw new ConflictError(
          "This confirmation has been revoked.",
          "ORDER_CONFIRMATION_REVOKED",
        );
      }
      if (existing.consumedAt !== null) {
        throw new ConflictError(
          "This confirmation has already been used.",
          "ORDER_CONFIRMATION_ALREADY_USED",
        );
      }
      if (existing.expiresAt <= params.now) {
        throw new ConflictError(
          "This confirmation has expired. Please preview your order again.",
          "ORDER_CONFIRMATION_EXPIRED",
        );
      }
      if (!existing.requiresHighValueApproval) {
        throw new UnprocessableEntityError(
          "This order does not require high-value approval.",
          "ORDER_HIGH_VALUE_APPROVAL_NOT_REQUIRED",
        );
      }

      const updated = await tx.orderConfirmation.update({
        where: { id: existing.id },
        data: { highValueApprovedAt: params.now },
      });
      return mapConfirmation(updated);
    });
  }

  async placeOrderFromConfirmationAtomic(
    input: PlaceOrderTransactionInput,
  ): Promise<OrderRecord> {
    return this.prisma.$transaction(
      async (tx) => {
        // 1. Row-lock confirmation and user to prevent concurrent double-consumption.
        await tx.$queryRaw`SELECT id FROM users WHERE id = ${input.userId} FOR UPDATE`;
        await tx.$queryRaw`SELECT id FROM order_confirmations WHERE confirmation_id_hash = ${input.confirmationIdHash} FOR UPDATE`;

        const confirmation = await tx.orderConfirmation.findUnique({
          where: { confirmationIdHash: input.confirmationIdHash },
        });
        if (!confirmation || confirmation.userId !== input.userId) {
          throw new UnprocessableEntityError(
            "Invalid order confirmation ID.",
            "ORDER_CONFIRMATION_INVALID",
          );
        }
        if (confirmation.revokedAt !== null) {
          throw new ConflictError(
            "This order confirmation has been revoked.",
            "ORDER_CONFIRMATION_REVOKED",
          );
        }
        if (confirmation.consumedAt !== null) {
          throw new ConflictError(
            "This order confirmation has already been used.",
            "ORDER_CONFIRMATION_ALREADY_USED",
          );
        }
        if (confirmation.expiresAt <= input.now) {
          throw new ConflictError(
            "This order confirmation has expired. Please generate a new order preview.",
            "ORDER_CONFIRMATION_EXPIRED",
          );
        }

        if (
          confirmation.requiresHighValueApproval &&
          confirmation.highValueApprovedAt === null
        ) {
          throw new UnprocessableEntityError(
            "Explicit high-value approval is required for orders above ₹2,000.00.",
            "ORDER_HIGH_VALUE_APPROVAL_REQUIRED",
          );
        }

        // 2. Re-read live cart, profile, address, restaurant & dishes inside transaction.
        const cart = await tx.cart.findFirst({
          where: {
            id: confirmation.cartId,
            userId: input.userId,
            status: CartStatus.ACTIVE,
          },
          include: {
            items: {
              include: { dish: true },
              orderBy: { dishId: "asc" },
            },
          },
        });
        if (!cart || cart.items.length === 0) {
          throw new ConflictError(
            "Your cart has changed or is no longer active. Please preview your order again.",
            "ORDER_CART_CHANGED",
          );
        }

        if (cart.restaurantId !== confirmation.restaurantId) {
          throw new ConflictError(
            "Your cart restaurant changed after preview. Please preview your order again.",
            "ORDER_CART_CHANGED",
          );
        }

        const restaurant = await tx.restaurant.findUnique({
          where: { id: confirmation.restaurantId },
        });
        if (!restaurant || !restaurant.isOpen) {
          throw new UnprocessableEntityError(
            "Restaurant is currently closed and cannot accept orders.",
            "ORDER_RESTAURANT_CLOSED",
          );
        }

        const address = await tx.address.findFirst({
          where: {
            id: confirmation.deliveryAddressId,
            userId: input.userId,
          },
        });
        if (!address) {
          throw new NotFoundError("Delivery address not found");
        }
        const liveAddressSnapshot = buildAddressSnapshot(address);
        if (
          canonicalJson(liveAddressSnapshot) !==
          canonicalJson(confirmation.addressSnapshot)
        ) {
          throw new ConflictError(
            "Delivery address was modified after preview. Please preview your order again.",
            "ORDER_ADDRESS_CHANGED",
          );
        }

        const profile = await tx.userProfile.findUnique({
          where: { userId: input.userId },
        });
        if (!profile) {
          throw new UnprocessableEntityError(
            "Your dietary profile is missing. Cannot verify order safety.",
            "PROFILE_MISSING",
          );
        }

        // 3. Revalidate diet + allergen safety against current DB records.
        for (const item of cart.items) {
          const safety = input.foodSafetyService.evaluateDishSafety(
            {
              id: item.dish.id,
              name: item.dish.name,
              vegType: item.dish.vegType,
              jainFriendly: item.dish.jainFriendly,
              allergens: item.dish.allergens,
            },
            {
              diet: profile.diet,
              allergens: toAllergenArray(profile.allergens),
            },
          );
          if (!safety.safe) {
            const first = safety.violations[0];
            const mappedCode =
              first?.code === "DISH_ALLERGEN_RESTRICTION"
                ? "ORDER_ALLERGEN_RESTRICTION"
                : first?.code === "DISH_DIET_RESTRICTION"
                  ? "ORDER_DIET_RESTRICTION"
                  : "MISSING_SAFETY_METADATA";
            throw new UnprocessableEntityError(
              first?.message ?? "Order contains an item violating dietary restrictions.",
              mappedCode,
              { violations: safety.violations },
            );
          }
        }

        // 4. Rebuild live pricing & cart snapshot and compare strictly with confirmation.
        const livePricing = input.pricingService.calculateOrderPricing(
          cart.items.map((item) => ({
            id: item.id,
            dishId: item.dishId,
            quantity: item.quantity,
            unitPrice: item.dish.price.toFixed(2),
          })),
        );
        const pricedByItemId = new Map(livePricing.items.map((p) => [p.id, p]));
        const liveCartSnapshot: CartSnapshot = {
          cartId: cart.id,
          restaurantId: cart.restaurantId,
          items: cart.items
            .map((item) => ({
              dishId: item.dishId,
              dishName: item.dish.name,
              quantity: item.quantity,
              unitPrice: pricedByItemId.get(item.id)?.unitPrice ?? item.dish.price.toFixed(2),
              itemSubtotal: pricedByItemId.get(item.id)?.subtotal ?? "0.00",
            }))
            .sort((a, b) => a.dishId.localeCompare(b.dishId)),
        };

        const confirmedCart = confirmation.cartSnapshot as unknown as CartSnapshot;
        const confirmedPricing =
          confirmation.pricingSnapshot as unknown as PricingSnapshot;

        const normalizedConfirmedCart: CartSnapshot = {
          ...confirmedCart,
          items: [...confirmedCart.items].sort((a, b) =>
            a.dishId.localeCompare(b.dishId),
          ),
        };

        // Compare cart composition (dish IDs & quantities) before pricing so
        // adding/removing items reports ORDER_CART_CHANGED rather than ORDER_PRICE_CHANGED.
        const liveComposition = liveCartSnapshot.items.map((i) => ({
          dishId: i.dishId,
          quantity: i.quantity,
        }));
        const confirmedComposition = normalizedConfirmedCart.items.map((i) => ({
          dishId: i.dishId,
          quantity: i.quantity,
        }));

        if (canonicalJson(liveComposition) !== canonicalJson(confirmedComposition)) {
          throw new ConflictError(
            "Your cart items changed after preview. Please preview your order again.",
            "ORDER_CART_CHANGED",
          );
        }

        if (livePricing.total !== confirmedPricing.total) {
          throw new ConflictError(
            "Order pricing changed after preview. Please preview your order again.",
            "ORDER_PRICE_CHANGED",
          );
        }

        if (
          canonicalJson(liveCartSnapshot) !==
          canonicalJson(normalizedConfirmedCart)
        ) {
          throw new ConflictError(
            "Your cart items changed after preview. Please preview your order again.",
            "ORDER_CART_CHANGED",
          );
        }

        // 5. Atomically consume confirmation (CAS guard prevents race double-spend).
        const consumeResult = await tx.orderConfirmation.updateMany({
          where: {
            id: confirmation.id,
            consumedAt: null,
            revokedAt: null,
          },
          data: { consumedAt: input.now },
        });
        if (consumeResult.count !== 1) {
          throw new ConflictError(
            "This order confirmation has already been used.",
            "ORDER_CONFIRMATION_ALREADY_USED",
          );
        }

        // 6. Create Order, historical OrderItems, initial OrderStatusHistory, and check out Cart.
        const orderId = randomUUID();
        const orderNumber = generateOrderNumber(input.now);

        await tx.order.create({
          data: {
            id: orderId,
            orderNumber,
            userId: input.userId,
            restaurantId: restaurant.id,
            deliveryAddressId: address.id,
            deliveryAddressSnapshot:
              liveAddressSnapshot as unknown as Prisma.InputJsonValue,
            confirmationId: confirmation.id,
            status: OrderStatus.PLACED,
            subtotal: new Prisma.Decimal(livePricing.subtotal),
            deliveryFee: new Prisma.Decimal(livePricing.deliveryFee),
            platformFee: new Prisma.Decimal(livePricing.platformFee),
            tax: new Prisma.Decimal(livePricing.tax),
            discount: new Prisma.Decimal(livePricing.discount),
            total: new Prisma.Decimal(livePricing.total),
            currency: livePricing.currency,
            specialInstructions: confirmation.specialInstructions,
            estimatedDeliveryMinutes: confirmation.estimatedDeliveryMinutes,
            simulatorNextTransitionAt: input.simulatorInitialTransitionAt,
            placedAt: input.now,
            items: {
              create: liveCartSnapshot.items.map((item) => ({
                id: randomUUID(),
                dishId: item.dishId,
                dishNameSnapshot: item.dishName,
                quantity: item.quantity,
                unitPriceSnapshot: new Prisma.Decimal(item.unitPrice),
                itemSubtotal: new Prisma.Decimal(item.itemSubtotal),
              })),
            },
            statusHistory: {
              create: {
                id: randomUUID(),
                previousStatus: null,
                newStatus: OrderStatus.PLACED,
                description: "Order placed after user confirmation.",
                metadata: {
                  highValueApproved: confirmation.highValueApprovedAt !== null,
                },
                createdAt: input.now,
              },
            },
          },
        });

        await tx.cart.update({
          where: { id: cart.id },
          data: { status: CartStatus.CHECKED_OUT, activeUserId: null },
        });

        const fullOrder = await tx.order.findUniqueOrThrow({
          where: { id: orderId },
          include: orderInclude,
        });
        return mapOrder(fullOrder);
      },
      { maxWait: 10000, timeout: 20000 },
    );
  }

  async listOrdersByUser(
    userId: string,
    filter: ListOrdersFilter,
  ): Promise<{ items: OrderRecord[]; total: number }> {
    const where: Prisma.OrderWhereInput = { userId };
    if (filter.status) where.status = filter.status;
    if (filter.fromDate || filter.toDate) {
      where.placedAt = {
        ...(filter.fromDate ? { gte: filter.fromDate } : {}),
        ...(filter.toDate ? { lte: filter.toDate } : {}),
      };
    }

    const skip = (filter.page - 1) * filter.limit;
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.order.findMany({
        where,
        include: orderInclude,
        orderBy: [{ placedAt: "desc" }, { id: "asc" }],
        skip,
        take: filter.limit,
      }),
      this.prisma.order.count({ where }),
    ]);

    return { items: rows.map(mapOrder), total };
  }

  async findOrderByIdForUser(
    orderId: string,
    userId: string,
  ): Promise<OrderRecord | null> {
    const row = await this.prisma.order.findFirst({
      where: { id: orderId, userId },
      include: orderInclude,
    });
    return row ? mapOrder(row) : null;
  }

  async cancelOrderAtomic(params: {
    orderId: string;
    userId: string;
    reason: string;
    now: Date;
    lifecycleService: OrderLifecycleService;
  }): Promise<OrderRecord> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM orders WHERE id = ${params.orderId} FOR UPDATE`;

      const existing = await tx.order.findFirst({
        where: { id: params.orderId, userId: params.userId },
      });
      if (!existing) {
        throw new NotFoundError("Order not found");
      }

      if (existing.status === OrderStatus.CANCELLED) {
        throw new ConflictError(
          "This order is already cancelled.",
          "ORDER_CANNOT_CANCEL",
        );
      }
      if (existing.status !== OrderStatus.PLACED) {
        throw new ConflictError(
          `Orders in ${existing.status} state cannot be cancelled by the customer.`,
          "ORDER_CANNOT_CANCEL",
        );
      }

      params.lifecycleService.assertValidTransition(
        existing.status,
        OrderStatus.CANCELLED,
      );

      await tx.order.update({
        where: { id: existing.id },
        data: {
          status: OrderStatus.CANCELLED,
          cancelledAt: params.now,
          simulatorNextTransitionAt: null,
        },
      });

      await tx.orderCancellation.create({
        data: {
          id: randomUUID(),
          orderId: existing.id,
          userId: params.userId,
          reason: params.reason,
          cancelledAt: params.now,
        },
      });

      await tx.orderStatusHistory.create({
        data: {
          id: randomUUID(),
          orderId: existing.id,
          previousStatus: existing.status,
          newStatus: OrderStatus.CANCELLED,
          description: "Order cancelled by customer.",
          metadata: { reason: params.reason },
          createdAt: params.now,
        },
      });

      const refreshed = await tx.order.findUniqueOrThrow({
        where: { id: existing.id },
        include: orderInclude,
      });
      return mapOrder(refreshed);
    });
  }

  async findOrdersDueForSimulation(
    now: Date,
    limit: number,
  ): Promise<
    Array<{
      id: string;
      status: OrderStatus;
      restaurantId: string;
      userId: string;
      orderNumber: string;
      restaurantName: string;
    }>
  > {
    const rows = await this.prisma.order.findMany({
      where: {
        status: {
          in: [
            OrderStatus.PLACED,
            OrderStatus.ACCEPTED,
            OrderStatus.PREPARING,
            OrderStatus.OUT_FOR_DELIVERY,
          ],
        },
        simulatorNextTransitionAt: {
          not: null,
          lte: now,
        },
      },
      select: {
        id: true,
        status: true,
        restaurantId: true,
        userId: true,
        orderNumber: true,
        restaurant: { select: { name: true } },
      },
      orderBy: { simulatorNextTransitionAt: "asc" },
      take: limit,
    });
    return rows.map((r) => ({
      id: r.id,
      status: r.status,
      restaurantId: r.restaurantId,
      userId: r.userId,
      orderNumber: r.orderNumber,
      restaurantName: r.restaurant.name,
    }));
  }

  async isRestaurantOpen(restaurantId: string): Promise<boolean> {
    const r = await this.prisma.restaurant.findUnique({
      where: { id: restaurantId },
      select: { isOpen: true },
    });
    return r?.isOpen === true;
  }

  async advanceOrderStatusAtomic(params: {
    orderId: string;
    expectedCurrentStatus: OrderStatus;
    nextStatus: OrderStatus;
    description: string;
    metadata?: Record<string, unknown>;
    now: Date;
    nextTransitionAt: Date | null;
  }): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const timestampUpdate: Prisma.OrderUpdateManyMutationInput = {
        status: params.nextStatus,
        simulatorNextTransitionAt: params.nextTransitionAt,
      };
      if (params.nextStatus === OrderStatus.ACCEPTED) {
        timestampUpdate.acceptedAt = params.now;
      } else if (params.nextStatus === OrderStatus.PREPARING) {
        timestampUpdate.preparingAt = params.now;
      } else if (params.nextStatus === OrderStatus.OUT_FOR_DELIVERY) {
        timestampUpdate.outForDeliveryAt = params.now;
      } else if (params.nextStatus === OrderStatus.DELIVERED) {
        timestampUpdate.deliveredAt = params.now;
      }

      // CAS prevents multiple simulator workers from double-advancing the same order.
      const updated = await tx.order.updateMany({
        where: {
          id: params.orderId,
          status: params.expectedCurrentStatus,
        },
        data: timestampUpdate,
      });
      if (updated.count !== 1) return false;

      await tx.orderStatusHistory.create({
        data: {
          id: randomUUID(),
          orderId: params.orderId,
          previousStatus: params.expectedCurrentStatus,
          newStatus: params.nextStatus,
          description: params.description,
          metadata: params.metadata
            ? (params.metadata as Prisma.InputJsonValue)
            : Prisma.JsonNull,
          createdAt: params.now,
        },
      });
      return true;
    });
  }
}
