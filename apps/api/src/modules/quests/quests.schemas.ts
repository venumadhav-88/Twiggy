import { z } from "zod";

export const generateQuestsBodySchema = z
  .object({
    budgetInr: z.number().finite().min(100).max(5000).optional(),
    includeAiCopy: z.boolean().default(true),
  })
  .strict()
  .optional()
  .transform((v) => ({
    budgetInr: v?.budgetInr,
    includeAiCopy: v?.includeAiCopy ?? true,
  }));

export const budgetChallengeBodySchema = z
  .object({
    budgetInr: z.coerce.number().finite().min(100).max(5000),
  })
  .strict()
  .transform((v) => ({
    budgetInr: Math.round(v.budgetInr),
  }));

export const questIdParamSchema = z
  .object({
    id: z.string().trim().min(2).max(36),
  })
  .strict()
  .transform((v) => ({ id: v.id }));

export const cuisineExplorerQuerySchema = z
  .object({
    city: z.string().trim().max(100).optional(),
  })
  .transform((v) => ({ city: v.city }));

export const aiQuestCopySchema = z
  .object({
    narrative: z.string().trim().min(8).max(260),
  })
  .strict();
