import { z } from "zod";

const booleanQuerySchema = z
  .enum(["true", "false", "1", "0"])
  .transform((val) => val === "true" || val === "1");

export const listRestaurantsQuerySchema = z
  .object({
    city: z.string().trim().min(1).max(100).optional(),
    cuisine: z.string().trim().min(1).max(150).optional(),
    search: z.string().trim().min(1).max(120).optional(),
    minRating: z.coerce.number().finite().min(0).max(5).optional(),
    maxPriceBand: z.coerce.number().int().min(1).max(4).optional(),
    isOpen: booleanQuerySchema.optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    sortBy: z.enum(["name", "rating", "priceBand", "city"]).default("rating"),
    sortOrder: z.enum(["asc", "desc"]).default("desc"),
  })
  .strict()
  .transform((val) => ({
    city: val.city,
    cuisine: val.cuisine,
    search: val.search,
    minRating: val.minRating,
    maxPriceBand: val.maxPriceBand,
    isOpen: val.isOpen,
    page: val.page,
    limit: val.limit,
    sortBy: val.sortBy,
    sortOrder: val.sortOrder,
  }));

export const restaurantIdParamSchema = z.object({
  id: z.string().trim().min(1).max(10),
});

export type ListRestaurantsQuery = z.infer<typeof listRestaurantsQuerySchema>;
