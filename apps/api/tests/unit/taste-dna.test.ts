import type { Diet } from "@twiggy-genie/database";
import { AdventureMode, Diet as DietEnum, TasteFeedbackType, VegType } from "@twiggy-genie/database";
import { describe, expect, it } from "vitest";
import { FoodSafetyService } from "../../src/modules/food-safety/food-safety.service.js";
import type { ProfileRepository } from "../../src/modules/profile/profile.repository.js";
import {
  InMemoryTasteDnaRepository,
  TasteDnaService,
  type TasteCandidateDish,
} from "../../src/modules/taste-dna/index.js";

const SAMPLE_DISHES: TasteCandidateDish[] = [
  {
    id: "D1",
    restaurantId: "R1",
    name: "Spicy Masala Dosa",
    vegType: VegType.veg,
    jainFriendly: false,
    spiceLevel: 4,
    allergens: [],
    price: "220.00",
    prepMinutes: 15,
    rating: "4.80",
    restaurant: {
      id: "R1",
      name: "Dosa Craft",
      city: "Bengaluru",
      cuisine: "South Indian",
      isOpen: true,
      rating: "4.70",
    },
  },
  {
    id: "D2",
    restaurantId: "R1",
    name: "Peanut Lemon Rice",
    vegType: VegType.veg,
    jainFriendly: true,
    spiceLevel: 3,
    allergens: ["peanut"],
    price: "190.00",
    prepMinutes: 12,
    rating: "4.90",
    restaurant: {
      id: "R1",
      name: "Dosa Craft",
      city: "Bengaluru",
      cuisine: "South Indian",
      isOpen: true,
      rating: "4.70",
    },
  },
  {
    id: "D3",
    restaurantId: "R2",
    name: "Spicy Hakka Noodles",
    vegType: VegType.veg,
    jainFriendly: false,
    spiceLevel: 4,
    allergens: ["soy"],
    price: "280.00",
    prepMinutes: 18,
    rating: "4.60",
    restaurant: {
      id: "R2",
      name: "Wok Club",
      city: "Bengaluru",
      cuisine: "Chinese",
      isOpen: true,
      rating: "4.50",
    },
  },
  {
    id: "D4",
    restaurantId: "R3",
    name: "Chettinad Chicken",
    vegType: VegType.nonveg,
    jainFriendly: false,
    spiceLevel: 4,
    allergens: [],
    price: "320.00",
    prepMinutes: 25,
    rating: "4.95",
    restaurant: {
      id: "R3",
      name: "Spice House",
      city: "Bengaluru",
      cuisine: "South Indian",
      isOpen: true,
      rating: "4.80",
    },
  },
  {
    id: "D5",
    restaurantId: "R4",
    name: "Luxury Truffle Platter",
    vegType: VegType.veg,
    jainFriendly: true,
    spiceLevel: 3,
    allergens: [],
    price: "950.00",
    prepMinutes: 30,
    rating: "4.90",
    restaurant: {
      id: "R4",
      name: "Fine Plate",
      city: "Bengaluru",
      cuisine: "North Indian",
      isOpen: true,
      rating: "4.85",
    },
  },
];

function setup(options?: { diet?: Diet; allergens?: string[]; budget?: number | null }) {
  const userA = "user-a-0000-0000-0000-000000000001";
  const userB = "user-b-0000-0000-0000-000000000002";

  const profiles = new Map<
    string,
    {
      id: string;
      userId: string;
      diet: Diet;
      allergens: string[];
      preferredCity: string | null;
      budget: number | null;
      spicePreference: number | null;
      createdAt: Date;
      updatedAt: Date;
    }
  >([
    [
      userA,
      {
        id: "prof-a",
        userId: userA,
        diet: options?.diet ?? DietEnum.VEG,
        allergens: options?.allergens ?? ["peanut"],
        preferredCity: "Bengaluru",
        budget: options?.budget !== undefined ? options.budget : 500,
        spicePreference: 4,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ],
    [
      userB,
      {
        id: "prof-b",
        userId: userB,
        diet: DietEnum.NONVEG,
        allergens: [] as string[],
        preferredCity: "Bengaluru",
        budget: 1500,
        spicePreference: 4,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ],
  ]);

  const profileRepo: ProfileRepository = {
    findByUserId: async (userId) => profiles.get(userId) ?? null,
    upsertByUserId: async (userId, data) => {
      const curr = profiles.get(userId)!;
      const next = { ...curr, ...data, updatedAt: new Date() };
      profiles.set(userId, next);
      return next;
    },
  };

  const tasteRepo = new InMemoryTasteDnaRepository(SAMPLE_DISHES);
  const service = new TasteDnaService(tasteRepo, profileRepo, new FoodSafetyService());

  return { service, tasteRepo, userA, userB };
}

describe("Genie Taste DNA service", () => {
  it("completes onboarding, persists explicit vs inferred fields, and resets cleanly", async () => {
    const { service, userA } = setup();

    const initial = await service.getSummary(userA);
    expect(initial.profile.onboardingCompleted).toBe(false);
    expect(initial.personality.estimatedNote).toContain("Estimated");

    const updated = await service.updateProfile(userA, {
      onboardingCompleted: true,
      spicePreference: 4,
      sweetnessPreference: 2,
      cuisines: [{ cuisine: "South Indian", score: 90 }],
      favouriteCategories: ["Dosa"],
      dislikedIngredients: ["soy"],
      adventureMode: AdventureMode.COMFORT,
    });

    expect(updated.profile.onboardingCompleted).toBe(true);
    expect(updated.profile.explicitFields).toContain("spicePreference");
    expect(updated.cuisines[0]?.source).toBe("EXPLICIT");
    expect(updated.historyCount).toBeGreaterThanOrEqual(1);

    const reset = await service.resetProfile(userA);
    expect(reset.profile.onboardingCompleted).toBe(false);
    expect(reset.profile.spicePreference).toBeNull();
    expect(reset.cuisines).toHaveLength(0);
    expect(reset.historyCount).toBeGreaterThan(updated.historyCount);
  });

  it("enforces hard dietary, allergen, dislike, and budget safety overrides before ranking", async () => {
    const { service, userA } = setup({ diet: DietEnum.VEG, allergens: ["peanut"], budget: 500 });
    await service.updateProfile(userA, {
      onboardingCompleted: true,
      spicePreference: 4,
      cuisines: [{ cuisine: "South Indian", score: 95 }],
      dislikedIngredients: ["soy"],
    });

    const result = await service.getRecommendations(userA, { limit: 10 });
    const ids = result.recommendations.map((r) => r.dish.id);

    expect(ids).toContain("D1");
    expect(ids).not.toContain("D2"); // peanut allergen blocked
    expect(ids).not.toContain("D3"); // disliked soy blocked
    expect(ids).not.toContain("D4"); // nonveg blocked for VEG user
    expect(ids).not.toContain("D5"); // ₹950 blocked by ₹500 budget
    expect(result.filteredOutBySafety).toBeGreaterThanOrEqual(2);
    expect(result.filteredOutByDislikes).toBeGreaterThanOrEqual(1);
  });

  it("changes recommendation ranking between COMFORT and EXPLORER Adventure Dial modes", async () => {
    const { service, userA } = setup({ diet: DietEnum.VEG, allergens: [], budget: 1000 });
    await service.updateProfile(userA, {
      onboardingCompleted: true,
      spicePreference: 4,
      cuisines: [{ cuisine: "South Indian", score: 95 }],
    });

    const comfort = await service.getRecommendations(userA, {
      adventureMode: AdventureMode.COMFORT,
      limit: 5,
    });
    expect(comfort.recommendations[0]?.dish.restaurant.cuisine).toBe("South Indian");
    expect(comfort.recommendations[0]?.familiarity).toBe("FAMILIAR");

    const explorer = await service.getRecommendations(userA, {
      adventureMode: AdventureMode.EXPLORER,
      limit: 5,
    });
    expect(explorer.recommendations[0]?.dish.restaurant.cuisine).not.toBe("South Indian");
    expect(explorer.recommendations[0]?.familiarity).toBe("EXPLORATORY");
  });

  it("deduplicates feedback, toggles opposite reactions, and enforces cross-user isolation", async () => {
    const { service, userA, userB } = setup({ diet: DietEnum.NONVEG, allergens: [], budget: 1500 });

    const like1 = await service.recordFeedback(userA, {
      dishId: "D1",
      feedbackType: TasteFeedbackType.LIKE,
    });
    const like2 = await service.recordFeedback(userA, {
      dishId: "D1",
      feedbackType: TasteFeedbackType.LIKE,
    });
    expect(like2.summary.stats.likesCount).toBe(1);
    expect(like1.feedback.id).toBe(like2.feedback.id);

    // Opposite reaction replaces LIKE with DISLIKE cleanly
    const dislike = await service.recordFeedback(userA, {
      dishId: "D1",
      feedbackType: TasteFeedbackType.DISLIKE,
    });
    expect(dislike.summary.stats.likesCount).toBe(0);
    expect(dislike.summary.stats.dislikesCount).toBe(1);

    // User B cannot delete User A's feedback
    await expect(
      service.removeFeedback(userB, dislike.feedback.id),
    ).rejects.toThrow("Feedback entry not found");

    // Repeated VIEW on same day dedupes
    await service.recordFeedback(userA, {
      dishId: "D3",
      feedbackType: TasteFeedbackType.VIEW,
    });
    await service.recordFeedback(userA, {
      dishId: "D3",
      feedbackType: TasteFeedbackType.VIEW,
    });
    const summaryA = await service.getSummary(userA);
    expect(
      summaryA.recentFeedback.filter(
        (f) => f.dishId === "D3" && f.feedbackType === TasteFeedbackType.VIEW,
      ),
    ).toHaveLength(1);
  });
});
