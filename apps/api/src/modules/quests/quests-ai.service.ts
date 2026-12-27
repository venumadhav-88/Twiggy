import { generateText, type LanguageModel } from "ai";
import { aiQuestCopySchema } from "./quests.schemas.js";

export interface QuestNarrativeInput {
  questType: string;
  title: string;
  targetCuisine: string | null;
  maxBudget: number | null;
  archetype: string;
  sampleDishName: string | null;
  sampleRestaurantName: string | null;
  diet: string;
}

/**
 * Generates short, appetizing mission copy using Gemini.
 * Security contract:
 * - Strictly advisory copy only: NEVER sets XP, rewards, budgets, or safety filters.
 * - Strictly validated via Zod before persistence.
 * - Gracefully returns null on any provider error/timeout/rate limit.
 */
export class QuestsAiService {
  constructor(private readonly getModel: () => LanguageModel | null) {}

  async generateMissionNarrative(
    input: QuestNarrativeInput,
  ): Promise<string | null> {
    let model: LanguageModel | null = null;
    try {
      model = this.getModel();
    } catch {
      return null;
    }
    if (!model) return null;

    const prompt = [
      "You write a single crisp, appetizing 1-sentence food quest mission line for Twiggy Genie.",
      "Rules: max 220 characters, no markdown, no XP numbers, no prices higher than the provided budget, never suggest ignoring dietary rules.",
      "Return ONLY valid JSON: {\"narrative\":\"...\"}.",
      `Quest type: ${input.questType}`,
      `Title: ${input.title}`,
      `Taste archetype: ${input.archetype}`,
      `Saved diet: ${input.diet}`,
      input.targetCuisine ? `Cuisine: ${input.targetCuisine}` : "",
      input.maxBudget ? `Max budget INR: ${input.maxBudget}` : "",
      input.sampleDishName ? `Featured dish: ${input.sampleDishName}` : "",
      input.sampleRestaurantName
        ? `Restaurant: ${input.sampleRestaurantName}`
        : "",
    ]
      .filter(Boolean)
      .join("\n");

    try {
      const result = await generateText({
        model,
        prompt,
        maxOutputTokens: 120,
        temperature: 0.5,
      });

      const raw = result.text.trim();
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (!jsonMatch) return null;
      const parsed = JSON.parse(jsonMatch[0]) as unknown;
      const validated = aiQuestCopySchema.safeParse(parsed);
      return validated.success ? validated.data.narrative : null;
    } catch {
      return null;
    }
  }
}
