import { Prisma, type PrismaClient } from "@twiggy-genie/database";
import { paiseToDecimalString, decimalToPaise } from "../pricing/pricing.service.js";
import type {
  ListRestaurantsFilter,
  RestaurantEntity,
  RestaurantMenuSummary,
} from "./restaurant.types.js";

export interface RestaurantRepository {
  list(
    filter: ListRestaurantsFilter,
  ): Promise<{ items: RestaurantEntity[]; total: number }>;
  findById(id: string): Promise<RestaurantEntity | null>;
  getMenuSummary(restaurantId: string): Promise<RestaurantMenuSummary>;
}

function mapRestaurant(row: {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  latitude: Prisma.Decimal;
  longitude: Prisma.Decimal;
  rating: Prisma.Decimal;
  openHours: Prisma.JsonValue;
  isOpen: boolean;
  priceBand: number;
}): RestaurantEntity {
  return {
    id: row.id,
    name: row.name,
    city: row.city,
    cuisine: row.cuisine,
    description: row.description,
    latitude: row.latitude.toFixed(7),
    longitude: row.longitude.toFixed(7),
    rating: row.rating.toFixed(2),
    openHours:
      typeof row.openHours === "object" && row.openHours !== null && !Array.isArray(row.openHours)
        ? (row.openHours as Record<string, unknown>)
        : { raw: String(row.openHours ?? "") },
    isOpen: row.isOpen,
    priceBand: row.priceBand,
  };
}

export class PrismaRestaurantRepository implements RestaurantRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async list(
    filter: ListRestaurantsFilter,
  ): Promise<{ items: RestaurantEntity[]; total: number }> {
    const where: Prisma.RestaurantWhereInput = {};

    if (filter.city !== undefined) {
      where.city = { equals: filter.city, mode: "insensitive" };
    }
    if (filter.cuisine !== undefined) {
      where.cuisine = { contains: filter.cuisine, mode: "insensitive" };
    }
    if (filter.search !== undefined) {
      where.OR = [
        { name: { contains: filter.search, mode: "insensitive" } },
        { cuisine: { contains: filter.search, mode: "insensitive" } },
        { city: { contains: filter.search, mode: "insensitive" } },
      ];
    }
    if (filter.minRating !== undefined) {
      where.rating = { gte: new Prisma.Decimal(filter.minRating.toFixed(2)) };
    }
    if (filter.maxPriceBand !== undefined) {
      where.priceBand = { lte: filter.maxPriceBand };
    }
    if (filter.isOpen !== undefined) {
      where.isOpen = filter.isOpen;
    }

    const orderBy: Prisma.RestaurantOrderByWithRelationInput[] = [
      { [filter.sortBy]: filter.sortOrder },
      { id: "asc" },
    ];

    const skip = (filter.page - 1) * filter.limit;

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.restaurant.findMany({
        where,
        orderBy,
        skip,
        take: filter.limit,
        select: {
          id: true,
          name: true,
          city: true,
          cuisine: true,
          description: true,
          latitude: true,
          longitude: true,
          rating: true,
          openHours: true,
          isOpen: true,
          priceBand: true,
        },
      }),
      this.prisma.restaurant.count({ where }),
    ]);

    return {
      items: rows.map(mapRestaurant),
      total,
    };
  }

  async findById(id: string): Promise<RestaurantEntity | null> {
    const row = await this.prisma.restaurant.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        city: true,
        cuisine: true,
        description: true,
        latitude: true,
        longitude: true,
        rating: true,
        openHours: true,
        isOpen: true,
        priceBand: true,
      },
    });
    return row ? mapRestaurant(row) : null;
  }

  async getMenuSummary(restaurantId: string): Promise<RestaurantMenuSummary> {
    const [vegCount, eggCount, nonvegCount, jainCount, priceAgg] =
      await this.prisma.$transaction([
        this.prisma.dish.count({
          where: { restaurantId, vegType: "veg" },
        }),
        this.prisma.dish.count({
          where: { restaurantId, vegType: "egg" },
        }),
        this.prisma.dish.count({
          where: { restaurantId, vegType: "nonveg" },
        }),
        this.prisma.dish.count({
          where: { restaurantId, jainFriendly: true },
        }),
        this.prisma.dish.aggregate({
          where: { restaurantId },
          _count: { _all: true },
          _min: { price: true },
          _max: { price: true },
        }),
      ]);

    return {
      totalDishes: priceAgg._count._all,
      vegCount,
      eggCount,
      nonvegCount,
      jainFriendlyCount: jainCount,
      minPrice: priceAgg._min.price
        ? paiseToDecimalString(decimalToPaise(priceAgg._min.price))
        : null,
      maxPrice: priceAgg._max.price
        ? paiseToDecimalString(decimalToPaise(priceAgg._max.price))
        : null,
    };
  }
}
