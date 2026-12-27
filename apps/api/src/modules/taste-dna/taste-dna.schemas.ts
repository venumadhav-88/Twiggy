import { AdventureMode, TasteFeedbackType } from "@twiggy-genie/database";
import { z } from "zod";

const ratingScale = z.number().int().min(0).max(5).nullable();
const cleanStringArray = z
  .array(z.string().trim().min(1).max(60))
  .max(25)
  .transform((arr) =>
    Array.from(new Set(arr.map((s) => s.trim().toLowerCase()))),
  );

export const tasteDnaUpdateSchema = z
  .object({
    onboardingCompleted: z.boolean().optional(),
    spicePreference: ratingScale.optional(),
    sweetnessPreference: ratingScale.optional(),
    tanginessPreference: ratingScale.optional(),
    savouryPreference: ratingScale.optional(),
    creaminessPreference: ratingScale.optional(),
    explorationLevel: z.number().int().min(0).max(100).optional(),
    adventureMode: z
      .enum([
        AdventureMode.COMFORT,
        AdventureMode.BALANCED,
        AdventureMode.EXPLORER,
      ])
      .optional(),
    traditionPreference: z
      .enum(["TRADITIONAL", "BALANCED", "EXPERIMENTAL"])
      .nullable()
      .optional(),
    favouriteIngredients: cleanStringArray.optional(),
    dislikedIngredients: cleanStringArray.optional(),
    favouriteCategories: z
      .array(z.string().trim().min(1).max(60))
      .max(15)
      .transform((arr) => Array.from(new Set(arr.map((s) => s.trim()))))
      .optional(),
    cuisines: z
      .array(
        z
          .object({
            cuisine: z.string().trim().min(1).max(100),
            score: z.number().min(0).max(100),
          })
          .transform((item) => ({
            cuisine: item.cuisine,
            score: item.score,
          })),
      )
      .max(20)
      .optional(),
  })
  .strict()
  .transform((val) => ({
    onboardingCompleted: val.onboardingCompleted,
    spicePreference: val.spicePreference,
    sweetnessPreference: val.sweetnessPreference,
    tanginessPreference: val.tanginessPreference,
    savouryPreference: val.savouryPreference,
    creaminessPreference: val.creaminessPreference,
    explorationLevel: val.explorationLevel,
    adventureMode: val.adventureMode,
    traditionPreference: val.traditionPreference,
    favouriteIngredients: val.favouriteIngredients,
    dislikedIngredients: val.dislikedIngredients,
    favouriteCategories: val.favouriteCategories,
    cuisines: val.cuisines,
  }));

export const adventureModeSchema = z
  .object({
    adventureMode: z.enum([
      AdventureMode.COMFORT,
      AdventureMode.BALANCED,
      AdventureMode.EXPLORER,
    ]),
  })
  .strict()
  .transform((val) => ({ adventureMode: val.adventureMode }));

export const tasteFeedbackSchema = z
  .object({
    dishId: z.string().trim().min(1).max(10),
    feedbackType: z.enum([
      TasteFeedbackType.VIEW,
      TasteFeedbackType.LIKE,
      TasteFeedbackType.DISLIKE,
      TasteFeedbackType.ADD_TO_CART,
      TasteFeedbackType.ORDER_COMPLETED,
      TasteFeedbackType.RATING,
    ]),
    rating: z.number().int().min(1).max(5).nullable().optional(),
    source: z.string().trim().min(1).max(30).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (
      data.feedbackType === TasteFeedbackType.RATING &&
      (data.rating === undefined || data.rating === null)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["rating"],
        message: "rating (1-5) is required when feedbackType is RATING",
      });
    }
  })
  .transform((val) => ({
    dishId: val.dishId,
    feedbackType: val.feedbackType,
    rating: val.rating,
    source: val.source,
  }));

export const tasteFeedbackIdParamSchema = z.object({
  id: z.string().uuid("Invalid feedback ID"),
});

export const tasteRecommendationsQuerySchema = z
  .object({
    city: z.string().trim().min(1).max(100).optional(),
    limit: z.coerce.number().int().min(1).max(30).default(12),
    onlyOpen: z
      .enum(["true", "false", "1", "0"])
      .transform((v) => v === "true" || v === "1")
      .optional(),
    maxPrice: z.coerce.number().finite().nonnegative().optional(),
    adventureMode: z
      .enum([
        AdventureMode.COMFORT,
        AdventureMode.BALANCED,
        AdventureMode.EXPLORER,
      ])
      .optional(),
  })
  .strict()
  .transform((v) => ({
    city: v.city,
    limit: v.limit,
    onlyOpen: v.onlyOpen,
    maxPrice: v.maxPrice,
    adventureMode: v.adventureMode,
  }));
