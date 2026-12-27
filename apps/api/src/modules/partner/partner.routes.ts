import { randomUUID } from "node:crypto";
import type { FastifyPluginAsync } from "fastify";
import { OrderStatus, UserRole, VegType } from "@twiggy-genie/database";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate.js";
import { requireRole } from "../../middleware/require-role.js";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../../shared/errors/app-error.js";
import { ok } from "../../shared/utils/response.js";
import { parseOrThrow, toAllergenArray } from "../../shared/utils/validation.js";

const updatePartnerRestaurantSchema = z
  .object({
    isOpen: z.boolean().optional(),
    description: z.string().trim().min(2).max(1000).optional(),
    priceBand: z.number().int().min(1).max(4).optional(),
    openHoursRaw: z.string().trim().min(3).max(40).optional(),
  })
  .strict()
  .transform((v) => ({ ...v }));

const partnerCreateDishSchema = z
  .object({
    name: z.string().trim().min(2).max(200),
    vegType: z.enum([VegType.veg, VegType.egg, VegType.nonveg]),
    jainFriendly: z.boolean().default(false),
    spiceLevel: z.number().int().min(0).max(5).default(2),
    allergens: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
    price: z.number().finite().positive().max(50000),
    prepMinutes: z.number().int().min(1).max(180).default(20),
  })
  .strict()
  .transform((v) => ({ ...v }));

const partnerUpdateDishSchema = z
  .object({
    name: z.string().trim().min(2).max(200).optional(),
    vegType: z.enum([VegType.veg, VegType.egg, VegType.nonveg]).optional(),
    jainFriendly: z.boolean().optional(),
    spiceLevel: z.number().int().min(0).max(5).optional(),
    allergens: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
    price: z.number().finite().positive().max(50000).optional(),
    prepMinutes: z.number().int().min(1).max(180).optional(),
  })
  .strict()
  .transform((v) => ({ ...v }));

const partnerOrderStatusSchema = z
  .object({
    status: z.enum([
      OrderStatus.ACCEPTED,
      OrderStatus.PREPARING,
      OrderStatus.OUT_FOR_DELIVERY,
      OrderStatus.DELIVERED,
      OrderStatus.CANCELLED,
    ]),
    reason: z.string().trim().max(300).optional(),
  })
  .strict()
  .transform((v) => ({
    status: v.status,
    reason: v.reason,
  }));

export const partnerRoutes: FastifyPluginAsync = async (fastify) => {
  const partnerGuard = [authenticate, requireRole(UserRole.RESTAURANT)];

  const getContext = (request: { authUser: { managedRestaurantId: string | null } | null }) => {
    if (!fastify.prisma) throw new BadRequestError("Database client is not available.");
    const restaurantId = request.authUser?.managedRestaurantId;
    if (!restaurantId) {
      throw new ForbiddenError(
        "No restaurant is linked to this partner account. Contact the platform admin.",
      );
    }
    return { prisma: fastify.prisma, restaurantId };
  };

  // --- DASHBOARD ---
  fastify.get(
    "/api/partner/dashboard",
    { preHandler: partnerGuard, schema: { tags: ["Restaurant Partner"] } },
    async (request, reply) => {
      const { prisma, restaurantId } = getContext(request);
      const [restaurant, dishCount, totalOrders, activeOrders, revenueAgg, recentOrders] =
        await Promise.all([
          prisma.restaurant.findUnique({ where: { id: restaurantId } }),
          prisma.dish.count({ where: { restaurantId } }),
          prisma.order.count({ where: { restaurantId } }),
          prisma.order.count({
            where: {
              restaurantId,
              status: {
                in: [
                  OrderStatus.PLACED,
                  OrderStatus.ACCEPTED,
                  OrderStatus.PREPARING,
                  OrderStatus.OUT_FOR_DELIVERY,
                ],
              },
            },
          }),
          prisma.order.aggregate({
            where: { restaurantId, status: { not: OrderStatus.CANCELLED } },
            _sum: { total: true },
          }),
          prisma.order.findMany({
            where: { restaurantId },
            orderBy: { placedAt: "desc" },
            take: 15,
            include: {
              user: { select: { fullName: true } },
              items: true,
            },
          }),
        ]);

      if (!restaurant) throw new NotFoundError("Assigned restaurant not found.");

      reply.status(200).send(
        ok({
          restaurant: {
            id: restaurant.id,
            name: restaurant.name,
            city: restaurant.city,
            cuisine: restaurant.cuisine,
            description: restaurant.description,
            rating: restaurant.rating.toFixed(2),
            isOpen: restaurant.isOpen,
            priceBand: restaurant.priceBand,
            openHours: restaurant.openHours,
          },
          stats: {
            dishCount,
            totalOrders,
            activeOrders,
            revenue: revenueAgg._sum.total?.toFixed(2) ?? "0.00",
          },
          orders: recentOrders.map((o) => ({
            id: o.id,
            orderNumber: o.orderNumber,
            status: o.status,
            total: o.total.toFixed(2),
            placedAt: o.placedAt.toISOString(),
            customerName: o.user.fullName,
            specialInstructions: o.specialInstructions,
            items: o.items.map((i) => ({
              dishName: i.dishNameSnapshot,
              quantity: i.quantity,
              subtotal: i.itemSubtotal.toFixed(2),
            })),
          })),
        }),
      );
    },
  );

  // --- UPDATE OWN RESTAURANT ---
  fastify.patch(
    "/api/partner/restaurant",
    { preHandler: partnerGuard, schema: { tags: ["Restaurant Partner"] } },
    async (request, reply) => {
      const { prisma, restaurantId } = getContext(request);
      const body = parseOrThrow(updatePartnerRestaurantSchema, request.body);

      const openHoursPatch = body.openHoursRaw
        ? {
            raw: body.openHoursRaw,
            open: body.openHoursRaw.split("-")[0]?.trim() ?? "09:00",
            close: body.openHoursRaw.split("-")[1]?.trim() ?? "22:30",
            closes_next_day: false,
          }
        : undefined;

      const updated = await prisma.restaurant.update({
        where: { id: restaurantId },
        data: {
          ...(body.isOpen !== undefined && { isOpen: body.isOpen }),
          ...(body.description !== undefined && { description: body.description }),
          ...(body.priceBand !== undefined && { priceBand: body.priceBand }),
          ...(openHoursPatch !== undefined && { openHours: openHoursPatch }),
        },
      });

      reply.status(200).send(
        ok({
          ...updated,
          rating: updated.rating.toFixed(2),
        }),
      );
    },
  );

  // --- OWN MENU DISHES ---
  fastify.get(
    "/api/partner/dishes",
    { preHandler: partnerGuard, schema: { tags: ["Restaurant Partner"] } },
    async (request, reply) => {
      const { prisma, restaurantId } = getContext(request);
      const rows = await prisma.dish.findMany({
        where: { restaurantId },
        orderBy: { name: "asc" },
      });
      reply.status(200).send(
        ok(
          rows.map((d) => ({
            id: d.id,
            name: d.name,
            vegType: d.vegType,
            jainFriendly: d.jainFriendly,
            spiceLevel: d.spiceLevel,
            allergens: toAllergenArray(d.allergens),
            price: d.price.toFixed(2),
            prepMinutes: d.prepMinutes,
            rating: d.rating.toFixed(2),
          })),
        ),
      );
    },
  );

  fastify.post(
    "/api/partner/dishes",
    { preHandler: partnerGuard, schema: { tags: ["Restaurant Partner"] } },
    async (request, reply) => {
      const { prisma, restaurantId } = getContext(request);
      const body = parseOrThrow(partnerCreateDishSchema, request.body);
      const id = `D${Math.floor(10000 + Math.random() * 89999)}`;
      const created = await prisma.dish.create({
        data: {
          id,
          restaurantId,
          name: body.name,
          vegType: body.vegType,
          jainFriendly: body.jainFriendly,
          spiceLevel: body.spiceLevel,
          allergens: body.allergens.map((a) => a.toLowerCase()),
          price: body.price,
          prepMinutes: body.prepMinutes,
          rating: 4.2,
        },
      });
      reply.status(201).send(
        ok({
          ...created,
          allergens: toAllergenArray(created.allergens),
          price: created.price.toFixed(2),
          rating: created.rating.toFixed(2),
        }),
      );
    },
  );

  fastify.patch(
    "/api/partner/dishes/:id",
    { preHandler: partnerGuard, schema: { tags: ["Restaurant Partner"] } },
    async (request, reply) => {
      const { prisma, restaurantId } = getContext(request);
      const { id } = request.params as { id: string };
      const body = parseOrThrow(partnerUpdateDishSchema, request.body);
      const existing = await prisma.dish.findUnique({ where: { id } });
      if (!existing || existing.restaurantId !== restaurantId) {
        throw new NotFoundError("Dish not found in your restaurant.");
      }
      const updated = await prisma.dish.update({
        where: { id },
        data: {
          ...(body.name !== undefined && { name: body.name }),
          ...(body.vegType !== undefined && { vegType: body.vegType }),
          ...(body.jainFriendly !== undefined && { jainFriendly: body.jainFriendly }),
          ...(body.spiceLevel !== undefined && { spiceLevel: body.spiceLevel }),
          ...(body.allergens !== undefined && {
            allergens: body.allergens.map((a) => a.toLowerCase()),
          }),
          ...(body.price !== undefined && { price: body.price }),
          ...(body.prepMinutes !== undefined && { prepMinutes: body.prepMinutes }),
        },
      });
      reply.status(200).send(
        ok({
          ...updated,
          allergens: toAllergenArray(updated.allergens),
          price: updated.price.toFixed(2),
          rating: updated.rating.toFixed(2),
        }),
      );
    },
  );

  fastify.delete(
    "/api/partner/dishes/:id",
    { preHandler: partnerGuard, schema: { tags: ["Restaurant Partner"] } },
    async (request, reply) => {
      const { prisma, restaurantId } = getContext(request);
      const { id } = request.params as { id: string };
      const existing = await prisma.dish.findUnique({ where: { id } });
      if (!existing || existing.restaurantId !== restaurantId) {
        throw new NotFoundError("Dish not found in your restaurant.");
      }
      await prisma.dish.delete({ where: { id } });
      reply.status(200).send(ok({ deleted: true, id }));
    },
  );

  // --- OWN ORDERS ---
  fastify.get(
    "/api/partner/orders",
    { preHandler: partnerGuard, schema: { tags: ["Restaurant Partner"] } },
    async (request, reply) => {
      const { prisma, restaurantId } = getContext(request);
      const rows = await prisma.order.findMany({
        where: { restaurantId },
        orderBy: { placedAt: "desc" },
        take: 50,
        include: {
          user: { select: { fullName: true } },
          items: true,
        },
      });
      reply.status(200).send(
        ok(
          rows.map((o) => ({
            id: o.id,
            orderNumber: o.orderNumber,
            status: o.status,
            total: o.total.toFixed(2),
            placedAt: o.placedAt.toISOString(),
            customerName: o.user.fullName,
            specialInstructions: o.specialInstructions,
            items: o.items.map((i) => ({
              dishName: i.dishNameSnapshot,
              quantity: i.quantity,
              subtotal: i.itemSubtotal.toFixed(2),
            })),
          })),
        ),
      );
    },
  );

  fastify.patch(
    "/api/partner/orders/:id/status",
    { preHandler: partnerGuard, schema: { tags: ["Restaurant Partner"] } },
    async (request, reply) => {
      const { prisma, restaurantId } = getContext(request);
      const { id } = request.params as { id: string };
      const body = parseOrThrow(partnerOrderStatusSchema, request.body);

      const order = await prisma.order.findUnique({
        where: { id },
        include: { restaurant: true },
      });
      if (!order || order.restaurantId !== restaurantId) {
        throw new NotFoundError("Order not found for your restaurant.");
      }

      if (body.status !== OrderStatus.CANCELLED) {
        fastify.orderLifecycleService.assertValidTransition(order.status, body.status);
      } else if (fastify.orderLifecycleService.isTerminalStatus(order.status)) {
        throw new ConflictError(`Cannot cancel order in status ${order.status}.`);
      }

      const now = new Date();
      const tsField = fastify.orderLifecycleService.getTimestampFieldForStatus(body.status);

      const updated = await prisma.$transaction(async (tx) => {
        const next = await tx.order.update({
          where: { id },
          data: { status: body.status, [tsField]: now },
        });
        await tx.orderStatusHistory.create({
          data: {
            id: randomUUID(),
            orderId: id,
            previousStatus: order.status,
            newStatus: body.status,
            description:
              body.reason ||
              `Status updated to ${body.status} by ${order.restaurant.name}.`,
          },
        });
        return next;
      });

      await fastify.notificationService
        .createOrderLifecycleNotification({
          userId: order.userId,
          orderId: order.id,
          orderNumber: order.orderNumber,
          restaurantName: order.restaurant.name,
          status: body.status,
          createdAt: now,
        })
        .catch(() => {});

      if (body.status === OrderStatus.DELIVERED) {
        await fastify.questsService.verifyAndRewardOrder(order.id, now).catch(() => {});
      }

      reply.status(200).send(
        ok({
          id: updated.id,
          orderNumber: updated.orderNumber,
          status: updated.status,
        }),
      );
    },
  );
};
