import { randomUUID } from "node:crypto";
import type { FastifyPluginAsync } from "fastify";
import {
  Diet,
  OrderStatus,
  UserRole,
  VegType,
  type Prisma,
} from "@twiggy-genie/database";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate.js";
import { requireRole } from "../../middleware/require-role.js";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from "../../shared/errors/app-error.js";
import { buildPaginationMeta, ok } from "../../shared/utils/response.js";
import { parseOrThrow, toAllergenArray } from "../../shared/utils/validation.js";
import { Argon2PasswordService } from "../auth/password.service.js";

const passwordService = new Argon2PasswordService();

const listUsersQuerySchema = z
  .object({
    search: z.string().trim().max(120).optional(),
    role: z.enum([UserRole.USER, UserRole.RESTAURANT, UserRole.ADMIN]).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(25),
  })
  .transform((v) => ({
    search: v.search,
    role: v.role,
    page: v.page,
    limit: v.limit,
  }));

const updateUserSchema = z
  .object({
    isActive: z.boolean().optional(),
    fullName: z.string().trim().min(2).max(120).optional(),
    role: z.enum([UserRole.USER, UserRole.RESTAURANT]).optional(),
    managedRestaurantId: z.string().trim().min(1).max(10).nullable().optional(),
  })
  .strict()
  .transform((v) => ({
    isActive: v.isActive,
    fullName: v.fullName,
    role: v.role,
    managedRestaurantId: v.managedRestaurantId,
  }));

const listRestaurantsQuerySchema = z
  .object({
    search: z.string().trim().max(120).optional(),
    city: z.string().trim().max(100).optional(),
    isOpen: z
      .enum(["true", "false"])
      .transform((v) => v === "true")
      .optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(150).default(30),
  })
  .transform((v) => ({
    search: v.search,
    city: v.city,
    isOpen: v.isOpen,
    page: v.page,
    limit: v.limit,
  }));

const createRestaurantSchema = z
  .object({
    id: z.string().trim().min(2).max(10).regex(/^[A-Za-z0-9_-]+$/),
    name: z.string().trim().min(2).max(200),
    city: z.string().trim().min(2).max(100),
    cuisine: z.string().trim().min(2).max(120),
    description: z.string().trim().min(2).max(1000),
    latitude: z.number().finite().min(-90).max(90).default(12.9716),
    longitude: z.number().finite().min(-180).max(180).default(77.5946),
    rating: z.number().finite().min(0).max(5).default(4.2),
    openHoursRaw: z.string().trim().min(3).max(40).default("09:00-22:30"),
    isOpen: z.boolean().default(true),
    priceBand: z.number().int().min(1).max(4).default(2),
  })
  .strict()
  .transform((v) => ({ ...v }));

const updateRestaurantSchema = z
  .object({
    name: z.string().trim().min(2).max(200).optional(),
    city: z.string().trim().min(2).max(100).optional(),
    cuisine: z.string().trim().min(2).max(120).optional(),
    description: z.string().trim().min(2).max(1000).optional(),
    rating: z.number().finite().min(0).max(5).optional(),
    isOpen: z.boolean().optional(),
    priceBand: z.number().int().min(1).max(4).optional(),
    openHoursRaw: z.string().trim().min(3).max(40).optional(),
  })
  .strict()
  .transform((v) => ({ ...v }));

const assignOwnerSchema = z
  .object({
    email: z.string().trim().email().transform((e) => e.toLowerCase()),
    fullName: z.string().trim().min(2).max(120),
    password: z.string().min(6).max(128),
    phoneNumber: z.string().trim().max(25).optional(),
  })
  .strict()
  .transform((v) => ({ ...v }));

const listDishesQuerySchema = z
  .object({
    search: z.string().trim().max(120).optional(),
    restaurantId: z.string().trim().max(10).optional(),
    vegType: z.enum([VegType.veg, VegType.egg, VegType.nonveg]).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(25),
  })
  .transform((v) => ({
    search: v.search,
    restaurantId: v.restaurantId,
    vegType: v.vegType,
    page: v.page,
    limit: v.limit,
  }));

const createDishSchema = z
  .object({
    id: z.string().trim().min(2).max(10).regex(/^[A-Za-z0-9_-]+$/),
    restaurantId: z.string().trim().min(1).max(10),
    name: z.string().trim().min(2).max(200),
    vegType: z.enum([VegType.veg, VegType.egg, VegType.nonveg]),
    jainFriendly: z.boolean().default(false),
    spiceLevel: z.number().int().min(0).max(5).default(2),
    allergens: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
    price: z.number().finite().positive().max(50000),
    prepMinutes: z.number().int().min(1).max(180).default(20),
    rating: z.number().finite().min(0).max(5).default(4.2),
  })
  .strict()
  .transform((v) => ({ ...v }));

const updateDishSchema = z
  .object({
    name: z.string().trim().min(2).max(200).optional(),
    vegType: z.enum([VegType.veg, VegType.egg, VegType.nonveg]).optional(),
    jainFriendly: z.boolean().optional(),
    spiceLevel: z.number().int().min(0).max(5).optional(),
    allergens: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
    price: z.number().finite().positive().max(50000).optional(),
    prepMinutes: z.number().int().min(1).max(180).optional(),
    rating: z.number().finite().min(0).max(5).optional(),
  })
  .strict()
  .transform((v) => ({ ...v }));

const listOrdersQuerySchema = z
  .object({
    status: z
      .enum([
        OrderStatus.PLACED,
        OrderStatus.ACCEPTED,
        OrderStatus.PREPARING,
        OrderStatus.OUT_FOR_DELIVERY,
        OrderStatus.DELIVERED,
        OrderStatus.CANCELLED,
      ])
      .optional(),
    search: z.string().trim().max(120).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(25),
  })
  .transform((v) => ({
    status: v.status,
    search: v.search,
    page: v.page,
    limit: v.limit,
  }));

const updateOrderStatusSchema = z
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

export const adminRoutes: FastifyPluginAsync = async (fastify) => {
  const adminGuard = [authenticate, requireRole(UserRole.ADMIN)];

  const getPrisma = () => {
    if (!fastify.prisma) {
      throw new BadRequestError("Database client is not available.");
    }
    return fastify.prisma;
  };

  // --- OVERVIEW DASHBOARD ---
  fastify.get(
    "/api/admin/overview",
    { preHandler: adminGuard, schema: { tags: ["Admin"] } },
    async (_request, reply) => {
      const prisma = getPrisma();
      const [
        totalUsers,
        customerUsers,
        restaurantUsers,
        totalRestaurants,
        openRestaurants,
        totalDishes,
        totalOrders,
        activeOrders,
        cancelledOrders,
        deliveredOrders,
        revenueAgg,
        tasteProfiles,
        feedbackCount,
        evalIntents,
        recentOrders,
        cityRows,
        statusRows,
      ] = await Promise.all([
        prisma.user.count(),
        prisma.user.count({ where: { role: UserRole.USER, isEvaluationUser: false } }),
        prisma.user.count({ where: { role: UserRole.RESTAURANT } }),
        prisma.restaurant.count(),
        prisma.restaurant.count({ where: { isOpen: true } }),
        prisma.dish.count(),
        prisma.order.count(),
        prisma.order.count({
          where: {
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
        prisma.order.count({ where: { status: OrderStatus.CANCELLED } }),
        prisma.order.count({ where: { status: OrderStatus.DELIVERED } }),
        prisma.order.aggregate({
          where: { status: { not: OrderStatus.CANCELLED } },
          _sum: { total: true },
        }),
        prisma.tasteProfile.count({ where: { onboardingCompleted: true } }),
        prisma.tasteFeedback.count(),
        prisma.evaluationIntent.count(),
        prisma.order.findMany({
          take: 10,
          orderBy: { placedAt: "desc" },
          include: {
            user: { select: { fullName: true, email: true } },
            restaurant: { select: { id: true, name: true, city: true } },
            items: true,
          },
        }),
        prisma.restaurant.groupBy({
          by: ["city"],
          _count: { id: true },
          orderBy: { _count: { id: "desc" } },
        }),
        prisma.order.groupBy({
          by: ["status"],
          _count: { id: true },
        }),
      ]);

      reply.status(200).send(
        ok({
          kpis: {
            totalUsers,
            customerUsers,
            restaurantUsers,
            totalRestaurants,
            openRestaurants,
            totalDishes,
            totalOrders,
            activeOrders,
            deliveredOrders,
            cancelledOrders,
            totalRevenue: revenueAgg._sum.total?.toFixed(2) ?? "0.00",
            tasteProfiles,
            feedbackCount,
            evalIntents,
          },
          cities: cityRows.map((c) => ({ city: c.city, count: c._count.id })),
          ordersByStatus: statusRows.map((s) => ({
            status: s.status,
            count: s._count.id,
          })),
          recentOrders: recentOrders.map((o) => ({
            id: o.id,
            orderNumber: o.orderNumber,
            status: o.status,
            total: o.total.toFixed(2),
            placedAt: o.placedAt.toISOString(),
            customerName: o.user.fullName,
            customerEmail: o.user.email,
            restaurantName: o.restaurant.name,
            restaurantCity: o.restaurant.city,
            itemCount: o.items.reduce((sum, i) => sum + i.quantity, 0),
          })),
        }),
      );
    },
  );

  // --- USERS MANAGEMENT ---
  fastify.get(
    "/api/admin/users",
    { preHandler: adminGuard, schema: { tags: ["Admin"] } },
    async (request, reply) => {
      const prisma = getPrisma();
      const query = parseOrThrow(listUsersQuerySchema, request.query);
      const where: Prisma.UserWhereInput = {};
      if (query.role) where.role = query.role;
      if (query.search) {
        where.OR = [
          { email: { contains: query.search, mode: "insensitive" } },
          { fullName: { contains: query.search, mode: "insensitive" } },
        ];
      }

      const [total, rows] = await Promise.all([
        prisma.user.count({ where }),
        prisma.user.findMany({
          where,
          orderBy: { createdAt: "desc" },
          skip: (query.page - 1) * query.limit,
          take: query.limit,
          include: {
            managedRestaurant: { select: { id: true, name: true, city: true } },
            profile: { select: { diet: true, preferredCity: true } },
            _count: { select: { orders: true } },
          },
        }),
      ]);

      reply.status(200).send(
        ok(
          rows.map((u) => ({
            id: u.id,
            email: u.email,
            fullName: u.fullName,
            phoneNumber: u.phoneNumber,
            role: u.role,
            isActive: u.isActive,
            isEvaluationUser: u.isEvaluationUser,
            managedRestaurant: u.managedRestaurant,
            diet: u.profile?.diet ?? null,
            preferredCity: u.profile?.preferredCity ?? null,
            orderCount: u._count.orders,
            lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
            createdAt: u.createdAt.toISOString(),
          })),
          buildPaginationMeta(query.page, query.limit, total),
        ),
      );
    },
  );

  fastify.patch(
    "/api/admin/users/:id",
    { preHandler: adminGuard, schema: { tags: ["Admin"] } },
    async (request, reply) => {
      const prisma = getPrisma();
      const { id } = request.params as { id: string };
      const body = parseOrThrow(updateUserSchema, request.body);

      const target = await prisma.user.findUnique({ where: { id } });
      if (!target) throw new NotFoundError("User not found");

      if (target.role === UserRole.ADMIN) {
        if (body.isActive === false) {
          throw new ConflictError("The primary ADMIN account cannot be deactivated.");
        }
        if (body.role) {
          throw new ConflictError("The primary ADMIN role cannot be changed.");
        }
      }

      if (body.managedRestaurantId) {
        const rest = await prisma.restaurant.findUnique({
          where: { id: body.managedRestaurantId },
        });
        if (!rest) {
          throw new NotFoundError(`Restaurant "${body.managedRestaurantId}" not found.`);
        }
      }

      const updated = await prisma.user.update({
        where: { id },
        data: {
          ...(body.isActive !== undefined && { isActive: body.isActive }),
          ...(body.fullName !== undefined && { fullName: body.fullName }),
          ...(body.role !== undefined && { role: body.role }),
          ...(body.managedRestaurantId !== undefined && {
            managedRestaurantId: body.managedRestaurantId,
            ...(body.managedRestaurantId !== null &&
              target.role !== UserRole.ADMIN && { role: UserRole.RESTAURANT }),
          }),
        },
        include: {
          managedRestaurant: { select: { id: true, name: true, city: true } },
        },
      });

      reply.status(200).send(
        ok({
          id: updated.id,
          email: updated.email,
          fullName: updated.fullName,
          role: updated.role,
          isActive: updated.isActive,
          managedRestaurant: updated.managedRestaurant,
        }),
      );
    },
  );

  // --- RESTAURANTS MANAGEMENT ---
  fastify.get(
    "/api/admin/restaurants",
    { preHandler: adminGuard, schema: { tags: ["Admin"] } },
    async (request, reply) => {
      const prisma = getPrisma();
      const query = parseOrThrow(listRestaurantsQuerySchema, request.query);
      const where: Prisma.RestaurantWhereInput = {};
      if (query.city) {
        where.city = { equals: query.city, mode: "insensitive" };
      }
      if (query.isOpen !== undefined) where.isOpen = query.isOpen;
      if (query.search) {
        where.OR = [
          { name: { contains: query.search, mode: "insensitive" } },
          { id: { contains: query.search, mode: "insensitive" } },
          { cuisine: { contains: query.search, mode: "insensitive" } },
        ];
      }

      const [total, rows] = await Promise.all([
        prisma.restaurant.count({ where }),
        prisma.restaurant.findMany({
          where,
          orderBy: { id: "asc" },
          skip: (query.page - 1) * query.limit,
          take: query.limit,
          include: {
            _count: { select: { dishes: true, orders: true } },
            managedByUsers: {
              select: { id: true, email: true, fullName: true, isActive: true },
            },
          },
        }),
      ]);

      reply.status(200).send(
        ok(
          rows.map((r) => ({
            id: r.id,
            name: r.name,
            city: r.city,
            cuisine: r.cuisine,
            description: r.description,
            rating: r.rating.toFixed(2),
            isOpen: r.isOpen,
            priceBand: r.priceBand,
            openHours: r.openHours,
            dishCount: r._count.dishes,
            orderCount: r._count.orders,
            owners: r.managedByUsers,
          })),
          buildPaginationMeta(query.page, query.limit, total),
        ),
      );
    },
  );

  fastify.post(
    "/api/admin/restaurants",
    { preHandler: adminGuard, schema: { tags: ["Admin"] } },
    async (request, reply) => {
      const prisma = getPrisma();
      const body = parseOrThrow(createRestaurantSchema, request.body);
      const exists = await prisma.restaurant.findUnique({ where: { id: body.id } });
      if (exists) {
        throw new ConflictError(`Restaurant ID "${body.id}" already exists.`);
      }
      const [openPart = "09:00", closePart = "22:30"] = body.openHoursRaw.split("-");
      const created = await prisma.restaurant.create({
        data: {
          id: body.id,
          name: body.name,
          city: body.city,
          cuisine: body.cuisine,
          description: body.description,
          latitude: body.latitude,
          longitude: body.longitude,
          rating: body.rating,
          isOpen: body.isOpen,
          priceBand: body.priceBand,
          openHours: {
            raw: body.openHoursRaw,
            open: openPart.trim(),
            close: closePart.trim(),
            closes_next_day: false,
          },
        },
      });
      reply.status(201).send(ok(created));
    },
  );

  fastify.patch(
    "/api/admin/restaurants/:id",
    { preHandler: adminGuard, schema: { tags: ["Admin"] } },
    async (request, reply) => {
      const prisma = getPrisma();
      const { id } = request.params as { id: string };
      const body = parseOrThrow(updateRestaurantSchema, request.body);

      const existing = await prisma.restaurant.findUnique({ where: { id } });
      if (!existing) throw new NotFoundError(`Restaurant "${id}" not found.`);

      const openHoursPatch = body.openHoursRaw
        ? {
            raw: body.openHoursRaw,
            open: body.openHoursRaw.split("-")[0]?.trim() ?? "09:00",
            close: body.openHoursRaw.split("-")[1]?.trim() ?? "22:30",
            closes_next_day: false,
          }
        : undefined;

      const updated = await prisma.restaurant.update({
        where: { id },
        data: {
          ...(body.name !== undefined && { name: body.name }),
          ...(body.city !== undefined && { city: body.city }),
          ...(body.cuisine !== undefined && { cuisine: body.cuisine }),
          ...(body.description !== undefined && { description: body.description }),
          ...(body.rating !== undefined && { rating: body.rating }),
          ...(body.isOpen !== undefined && { isOpen: body.isOpen }),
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

  fastify.delete(
    "/api/admin/restaurants/:id",
    { preHandler: adminGuard, schema: { tags: ["Admin"] } },
    async (request, reply) => {
      const prisma = getPrisma();
      const { id } = request.params as { id: string };
      const orderCount = await prisma.order.count({ where: { restaurantId: id } });
      if (orderCount > 0) {
        throw new ConflictError(
          `Cannot delete restaurant "${id}" because it has ${orderCount} order record(s). Close it instead.`,
        );
      }
      await prisma.dish.deleteMany({ where: { restaurantId: id } });
      await prisma.restaurant.delete({ where: { id } });
      reply.status(200).send(ok({ deleted: true, id }));
    },
  );

  // Create or update a dedicated RESTAURANT partner login for a restaurant
  fastify.post(
    "/api/admin/restaurants/:id/owner",
    { preHandler: adminGuard, schema: { tags: ["Admin"] } },
    async (request, reply) => {
      const prisma = getPrisma();
      const { id } = request.params as { id: string };
      const body = parseOrThrow(assignOwnerSchema, request.body);

      const restaurant = await prisma.restaurant.findUnique({ where: { id } });
      if (!restaurant) throw new NotFoundError(`Restaurant "${id}" not found.`);

      const passwordHash = await passwordService.hash(body.password);
      const existingUser = await prisma.user.findUnique({
        where: { email: body.email },
      });

      if (existingUser && existingUser.role === UserRole.ADMIN) {
        throw new ConflictError("Cannot reassign the primary ADMIN account.");
      }

      const owner = existingUser
        ? await prisma.user.update({
            where: { id: existingUser.id },
            data: {
              fullName: body.fullName,
              passwordHash,
              role: UserRole.RESTAURANT,
              managedRestaurantId: id,
              isActive: true,
              ...(body.phoneNumber !== undefined && { phoneNumber: body.phoneNumber }),
            },
          })
        : await prisma.$transaction(async (tx) => {
            const uid = randomUUID();
            return tx.user.create({
              data: {
                id: uid,
                email: body.email,
                fullName: body.fullName,
                passwordHash,
                phoneNumber: body.phoneNumber ?? null,
                role: UserRole.RESTAURANT,
                managedRestaurantId: id,
                isActive: true,
                emailVerified: true,
                profile: {
                  create: {
                    id: randomUUID(),
                    diet: Diet.NONVEG,
                    allergens: [],
                    preferredCity: restaurant.city,
                  },
                },
              },
            });
          });

      reply.status(201).send(
        ok({
          id: owner.id,
          email: owner.email,
          fullName: owner.fullName,
          role: owner.role,
          managedRestaurantId: owner.managedRestaurantId,
          restaurantName: restaurant.name,
        }),
      );
    },
  );

  // --- DISHES MANAGEMENT ---
  fastify.get(
    "/api/admin/dishes",
    { preHandler: adminGuard, schema: { tags: ["Admin"] } },
    async (request, reply) => {
      const prisma = getPrisma();
      const query = parseOrThrow(listDishesQuerySchema, request.query);
      const where: Prisma.DishWhereInput = {};
      if (query.restaurantId) where.restaurantId = query.restaurantId;
      if (query.vegType) where.vegType = query.vegType;
      if (query.search) {
        where.OR = [
          { name: { contains: query.search, mode: "insensitive" } },
          { id: { contains: query.search, mode: "insensitive" } },
        ];
      }

      const [total, rows] = await Promise.all([
        prisma.dish.count({ where }),
        prisma.dish.findMany({
          where,
          orderBy: { id: "asc" },
          skip: (query.page - 1) * query.limit,
          take: query.limit,
          include: { restaurant: { select: { id: true, name: true, city: true, cuisine: true } } },
        }),
      ]);

      reply.status(200).send(
        ok(
          rows.map((d) => ({
            id: d.id,
            restaurantId: d.restaurantId,
            name: d.name,
            vegType: d.vegType,
            jainFriendly: d.jainFriendly,
            spiceLevel: d.spiceLevel,
            allergens: toAllergenArray(d.allergens),
            price: d.price.toFixed(2),
            prepMinutes: d.prepMinutes,
            rating: d.rating.toFixed(2),
            restaurant: d.restaurant,
          })),
          buildPaginationMeta(query.page, query.limit, total),
        ),
      );
    },
  );

  fastify.post(
    "/api/admin/dishes",
    { preHandler: adminGuard, schema: { tags: ["Admin"] } },
    async (request, reply) => {
      const prisma = getPrisma();
      const body = parseOrThrow(createDishSchema, request.body);
      const rest = await prisma.restaurant.findUnique({ where: { id: body.restaurantId } });
      if (!rest) throw new NotFoundError(`Restaurant "${body.restaurantId}" not found.`);
      const created = await prisma.dish.create({
        data: {
          id: body.id,
          restaurantId: body.restaurantId,
          name: body.name,
          vegType: body.vegType,
          jainFriendly: body.jainFriendly,
          spiceLevel: body.spiceLevel,
          allergens: body.allergens.map((a) => a.toLowerCase()),
          price: body.price,
          prepMinutes: body.prepMinutes,
          rating: body.rating,
        },
      });
      reply.status(201).send(
        ok({
          ...created,
          price: created.price.toFixed(2),
          rating: created.rating.toFixed(2),
        }),
      );
    },
  );

  fastify.patch(
    "/api/admin/dishes/:id",
    { preHandler: adminGuard, schema: { tags: ["Admin"] } },
    async (request, reply) => {
      const prisma = getPrisma();
      const { id } = request.params as { id: string };
      const body = parseOrThrow(updateDishSchema, request.body);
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
          ...(body.rating !== undefined && { rating: body.rating }),
        },
      });
      reply.status(200).send(
        ok({
          ...updated,
          price: updated.price.toFixed(2),
          rating: updated.rating.toFixed(2),
        }),
      );
    },
  );

  fastify.delete(
    "/api/admin/dishes/:id",
    { preHandler: adminGuard, schema: { tags: ["Admin"] } },
    async (request, reply) => {
      const prisma = getPrisma();
      const { id } = request.params as { id: string };
      await prisma.dish.delete({ where: { id } });
      reply.status(200).send(ok({ deleted: true, id }));
    },
  );

  // --- ORDERS MANAGEMENT ---
  fastify.get(
    "/api/admin/orders",
    { preHandler: adminGuard, schema: { tags: ["Admin"] } },
    async (request, reply) => {
      const prisma = getPrisma();
      const query = parseOrThrow(listOrdersQuerySchema, request.query);
      const where: Prisma.OrderWhereInput = {};
      if (query.status) where.status = query.status;
      if (query.search) {
        where.OR = [
          { orderNumber: { contains: query.search, mode: "insensitive" } },
          { user: { email: { contains: query.search, mode: "insensitive" } } },
          { restaurant: { name: { contains: query.search, mode: "insensitive" } } },
        ];
      }

      const [total, rows] = await Promise.all([
        prisma.order.count({ where }),
        prisma.order.findMany({
          where,
          orderBy: { placedAt: "desc" },
          skip: (query.page - 1) * query.limit,
          take: query.limit,
          include: {
            user: { select: { id: true, fullName: true, email: true } },
            restaurant: { select: { id: true, name: true, city: true } },
            items: true,
          },
        }),
      ]);

      reply.status(200).send(
        ok(
          rows.map((o) => ({
            id: o.id,
            orderNumber: o.orderNumber,
            status: o.status,
            subtotal: o.subtotal.toFixed(2),
            total: o.total.toFixed(2),
            placedAt: o.placedAt.toISOString(),
            customer: o.user,
            restaurant: o.restaurant,
            items: o.items.map((i) => ({
              dishName: i.dishNameSnapshot,
              quantity: i.quantity,
              subtotal: i.itemSubtotal.toFixed(2),
            })),
          })),
          buildPaginationMeta(query.page, query.limit, total),
        ),
      );
    },
  );

  fastify.patch(
    "/api/admin/orders/:id/status",
    { preHandler: adminGuard, schema: { tags: ["Admin"] } },
    async (request, reply) => {
      const prisma = getPrisma();
      const { id } = request.params as { id: string };
      const body = parseOrThrow(updateOrderStatusSchema, request.body);

      const order = await prisma.order.findUnique({
        where: { id },
        include: { restaurant: true },
      });
      if (!order) throw new NotFoundError("Order not found");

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
              `Status updated to ${body.status} by Admin (${request.authUser?.email}).`,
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

  // --- TASTE DNA & EVAL ANALYTICS ---
  fastify.get(
    "/api/admin/insights",
    { preHandler: adminGuard, schema: { tags: ["Admin"] } },
    async (_request, reply) => {
      const prisma = getPrisma();
      const [modes, topCuisines, evalIntents, totalFeedback] = await Promise.all([
        prisma.tasteProfile.groupBy({
          by: ["adventureMode"],
          _count: { id: true },
        }),
        prisma.tasteCuisinePreference.groupBy({
          by: ["cuisine"],
          _count: { id: true },
          _avg: { preferenceScore: true },
          orderBy: { _count: { id: "desc" } },
          take: 8,
        }),
        prisma.evaluationIntent.findMany({
          orderBy: { id: "asc" },
          take: 40,
          select: { id: true, requestText: true, profile: true },
        }),
        prisma.tasteFeedback.count(),
      ]);

      reply.status(200).send(
        ok({
          adventureModes: modes.map((m) => ({
            mode: m.adventureMode,
            count: m._count.id,
          })),
          topCuisines: topCuisines.map((c) => ({
            cuisine: c.cuisine,
            users: c._count.id,
            avgScore: Math.round(Number(c._avg.preferenceScore ?? 0)),
          })),
          totalFeedback,
          evaluationIntents: evalIntents,
        }),
      );
    },
  );
};
