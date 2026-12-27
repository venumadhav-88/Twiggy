import { describe, expect, it } from "vitest";
import { Diet, QuestStatus, QuestType, VegType } from "@twiggy-genie/database";
import { FoodSafetyService } from "../../src/modules/food-safety/food-safety.service.js";
import {
  InMemoryQuestsRepository,
  QuestsAiService,
  QuestsService,
  type QuestCandidateDish,
} from "../../src/modules/quests/index.js";
import {
  InMemoryTasteDnaRepository,
  TasteDnaService,
} from "../../src/modules/taste-dna/index.js";
import type { ProfileRepository } from "../../src/modules/profile/profile.repository.js";
import type { UserProfileEntity } from "../../src/modules/profile/profile.types.js";

function makeProfileRepo(profile: UserProfileEntity): ProfileRepository {
  return {
    async findByUserId() {
      return profile;
    },
    async upsertByUserId(_userId, data) {
      return { ...profile, ...data };
    },
  } as ProfileRepository;
}

const SAMPLE_DISHES: QuestCandidateDish[] = [
  {
    id: "D101",
    name: "Jain Paneer Tikka Bowl",
    price: "220.00",
    rating: "4.60",
    spiceLevel: 2,
    vegType: VegType.veg,
    jainFriendly: true,
    allergens: ["dairy"],
    prepMinutes: 18,
    restaurantId: "R10",
    restaurantName: "Satvik Kitchen",
    restaurantCity: "Bengaluru",
    cuisine: "North Indian",
    restaurantIsOpen: true,
  },
  {
    id: "D102",
    name: "Chettinad Veg Roast",
    price: "240.00",
    rating: "4.50",
    spiceLevel: 4,
    vegType: VegType.veg,
    jainFriendly: false,
    allergens: [],
    prepMinutes: 20,
    restaurantId: "R11",
    restaurantName: "Madurai Spice",
    restaurantCity: "Bengaluru",
    cuisine: "South Indian",
    restaurantIsOpen: true,
  },
  {
    id: "D103",
    name: "Chicken Dum Biryani",
    price: "290.00",
    rating: "4.80",
    spiceLevel: 4,
    vegType: VegType.nonveg,
    jainFriendly: false,
    allergens: [],
    prepMinutes: 25,
    restaurantId: "R12",
    restaurantName: "Nizam House",
    restaurantCity: "Bengaluru",
    cuisine: "Hyderabadi",
    restaurantIsOpen: true,
  },
  {
    id: "D104",
    name: "Peanut Sesame Noodles",
    price: "190.00",
    rating: "4.40",
    spiceLevel: 3,
    vegType: VegType.veg,
    jainFriendly: false,
    allergens: ["peanuts"],
    prepMinutes: 15,
    restaurantId: "R13",
    restaurantName: "Wok Studio",
    restaurantCity: "Bengaluru",
    cuisine: "Chinese",
    restaurantIsOpen: true,
  },
];

function setup(options?: {
  diet?: Diet;
  allergens?: string[];
  budget?: number | null;
  aiFail?: boolean;
}) {
  const userId = "user-quest-test";
  const profile: UserProfileEntity = {
    id: "prof-1",
    userId,
    diet: options?.diet ?? Diet.VEG,
    allergens: options?.allergens ?? ["peanuts"],
    preferredCity: "Bengaluru",
    budget: options?.budget ?? 250,
    spicePreference: 3,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const foodSafety = new FoodSafetyService();
  const profileRepo = makeProfileRepo(profile);
  const tasteRepo = new InMemoryTasteDnaRepository();
  const tasteService = new TasteDnaService(tasteRepo, profileRepo, foodSafety);
  const questsRepo = new InMemoryQuestsRepository(SAMPLE_DISHES);
  const aiService = new QuestsAiService(() => {
    if (options?.aiFail) {
      throw new Error("Simulated Gemini outage");
    }
    return null;
  });

  const service = new QuestsService(
    questsRepo,
    profileRepo,
    foodSafety,
    tasteService,
    aiService,
  );

  return { userId, questsRepo, service };
}

describe("Genie Food Quests Service", () => {
  it("enforces diet and allergen exclusions when generating quests", async () => {
    const { userId, service } = setup({
      diet: Diet.VEG,
      allergens: ["peanuts"],
      budget: 250,
    });
    const quests = await service.generateQuests(userId, { includeAiCopy: false });
    expect(quests.length).toBeGreaterThanOrEqual(2);

    for (const q of quests) {
      for (const dish of q.recommendedDishes) {
        expect(dish.vegType).toBe(VegType.veg);
        expect(dish.allergens).not.toContain("peanuts");
        expect(dish.id).not.toBe("D103"); // nonveg
        expect(dish.id).not.toBe("D104"); // peanuts
      }
    }
  });

  it("enforces Jain-friendly restriction strictly", async () => {
    const { userId, service } = setup({
      diet: Diet.JAIN,
      allergens: [],
      budget: 300,
    });
    const quests = await service.generateQuests(userId, { includeAiCopy: false });
    expect(quests.length).toBeGreaterThan(0);
    for (const q of quests) {
      for (const dish of q.recommendedDishes) {
        expect(dish.jainFriendly).toBe(true);
      }
    }
  });

  it("enforces budget ceiling in Budget Challenge creation", async () => {
    const { userId, service } = setup({
      diet: Diet.VEG,
      allergens: ["peanuts"],
      budget: 250,
    });
    const quest = await service.createOrUpdateBudgetChallenge(userId, 230);
    expect(quest.type).toBe(QuestType.BUDGET_CHALLENGE);
    expect(quest.maxBudget).toBe(230);
    for (const dish of quest.recommendedDishes) {
      expect(Number(dish.price)).toBeLessThanOrEqual(230);
    }
  });

  it("never awards XP for CANCELLED orders and rewards DELIVERED orders idempotently", async () => {
    const { userId, questsRepo, service } = setup({
      diet: Diet.VEG,
      allergens: ["peanuts"],
      budget: 250,
    });
    await service.generateQuests(userId, { includeAiCopy: false });

    questsRepo.seedOrder({
      orderId: "ord-cancelled",
      userId,
      restaurantId: "R11",
      restaurantName: "Madurai Spice",
      cuisine: "South Indian",
      status: "CANCELLED",
      total: 240,
      items: [{ dishId: "D102", dishName: "Chettinad Veg Roast", unitPrice: 240, quantity: 1, rating: 4.5 }],
      occurredAt: new Date(),
    });
    const cancelledRes = await service.verifyAndRewardOrder("ord-cancelled");
    expect(cancelledRes.verified).toBe(false);
    expect(cancelledRes.xpAwardedTotal).toBe(0);

    questsRepo.seedOrder({
      orderId: "ord-delivered",
      userId,
      restaurantId: "R11",
      restaurantName: "Madurai Spice",
      cuisine: "South Indian",
      status: "DELIVERED",
      total: 240,
      items: [{ dishId: "D102", dishName: "Chettinad Veg Roast", unitPrice: 240, quantity: 1, rating: 4.5 }],
      occurredAt: new Date(),
    });

    // Fire concurrent duplicate verifications
    const [r1, r2] = await Promise.all([
      service.verifyAndRewardOrder("ord-delivered"),
      service.verifyAndRewardOrder("ord-delivered"),
    ]);

    const totalXpAwarded = r1.xpAwardedTotal + r2.xpAwardedTotal;
    expect(totalXpAwarded).toBeGreaterThan(0);

    // Calling a third time must award 0 extra XP
    const r3 = await service.verifyAndRewardOrder("ord-delivered");
    expect(r3.xpAwardedTotal).toBe(0);
    expect(r3.completedQuests).toHaveLength(0);
  });

  it("blocks self-claiming an ACTIVE unverified quest and handles Gemini failures gracefully", async () => {
    const { userId, service } = setup({ aiFail: true });
    const quests = await service.generateQuests(userId, { includeAiCopy: true });
    expect(quests.length).toBeGreaterThan(0);
    const active = quests.find((q) => q.status === QuestStatus.ACTIVE)!;
    expect(active.aiNarrative).toBeNull();

    await expect(service.claimCompletedQuest(userId, active.id)).rejects.toThrow(
      /Complete a verified qualifying order/,
    );
  });
});
