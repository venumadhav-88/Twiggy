import { describe, expect, it } from "vitest";
import { buildApp } from "../../src/app.js";
import { loadAppConfig } from "../../src/config/env.js";
import { DatasetCommerceDatabase } from "./commerce-dataset-db.js";
import {
  InMemoryConversationRepository,
  InMemoryTokenUsageRepository,
} from "./in-memory-conversation-repo.js";
import { InMemoryDatabase, TEST_ENV_OVERRIDES } from "./in-memory-db.js";
import { InMemoryOrderRepository } from "./in-memory-order-repo.js";

function makeRepos() {
  const userDb = new InMemoryDatabase();
  const commerceDb = new DatasetCommerceDatabase();
  const orderRepo = new InMemoryOrderRepository(userDb, commerceDb);
  return {
    authRepository: userDb.createAuthRepository(),
    profileRepository: userDb.createProfileRepository(),
    addressesRepository: userDb.createAddressesRepository(),
    restaurantRepository: commerceDb.createRestaurantRepository(),
    menuRepository: commerceDb.createMenuRepository(),
    cartRepository: commerceDb.createCartRepository(),
    orderRepository: orderRepo,
    conversationRepository: new InMemoryConversationRepository(),
    tokenUsageRepository: new InMemoryTokenUsageRepository(),
  };
}

describe("Phase 13: Serverless readiness (stateless MCP + simulator tick)", () => {
  it("protects POST /api/internal/simulator/tick with CRON_SECRET", async () => {
    const cronSecret = "test-cron-secret-value-at-least-16-chars";
    const app = await buildApp({
      config: loadAppConfig({
        ...TEST_ENV_OVERRIDES,
        ORDER_SIMULATOR_ENABLED: "false",
        CRON_SECRET: cronSecret,
      }),
      prisma: null,
      ...makeRepos(),
    });

    const missing = await app.inject({
      method: "POST",
      url: "/api/internal/simulator/tick",
    });
    expect(missing.statusCode).toBe(401);

    const wrong = await app.inject({
      method: "POST",
      url: "/api/internal/simulator/tick",
      headers: { authorization: "Bearer wrong-secret-value-12345" },
    });
    expect(wrong.statusCode).toBe(401);

    const valid = await app.inject({
      method: "POST",
      url: "/api/internal/simulator/tick",
      headers: { authorization: `Bearer ${cronSecret}` },
    });
    expect(valid.statusCode).toBe(200);
    const body = valid.json() as {
      success: boolean;
      data: { checked: number; advanced: number; skipped: number };
    };
    expect(body.success).toBe(true);
    expect(body.data.checked).toBe(0);

    await app.close();
  });

  it("supports stateless Streamable HTTP /mcp with eval token and rejects GET/DELETE with 405", async () => {
    const app = await buildApp({
      config: loadAppConfig({
        ...TEST_ENV_OVERRIDES,
        ORDER_SIMULATOR_ENABLED: "false",
        MCP_STATELESS_MODE: "true",
      }),
      prisma: null,
      ...makeRepos(),
    });

    const unauthPost = await app.inject({
      method: "POST",
      url: "/mcp",
      headers: { accept: "application/json, text/event-stream" },
      payload: { jsonrpc: "2.0", id: 1, method: "tools/list" },
    });
    expect(unauthPost.statusCode).toBe(401);

    const tokenRes = await app.inject({
      method: "POST",
      url: "/api/eval/token",
      payload: {
        diet: "veg",
        allergens: ["peanut"],
        city: "Bengaluru",
      },
    });
    expect(tokenRes.statusCode).toBe(200);
    const evalToken = (tokenRes.json() as { token?: string }).token;
    expect(evalToken).toBeTruthy();

    const headers = {
      authorization: `Bearer ${evalToken}`,
      accept: "application/json, text/event-stream",
      "content-type": "application/json",
    };

    // Call tools/list directly with no Mcp-Session-Id header.
    const listRes = await app.inject({
      method: "POST",
      url: "/mcp",
      headers,
      payload: { jsonrpc: "2.0", id: 2, method: "tools/list" },
    });
    expect(listRes.statusCode).toBe(200);
    const listJson = listRes.json() as {
      result: { tools: Array<{ name: string }> };
    };
    const names = listJson.result.tools.map((t) => t.name).sort();
    expect(names).toEqual([
      "add_to_cart",
      "cancel_order",
      "get_menu",
      "place_order",
      "preview_order",
      "search_restaurants",
      "track_order",
      "view_cart",
    ]);

    // Invoke search_restaurants without session ID.
    const searchRes = await app.inject({
      method: "POST",
      url: "/mcp",
      headers,
      payload: {
        jsonrpc: "2.0",
        id: 3,
        method: "tools/call",
        params: {
          name: "search_restaurants",
          arguments: { city: "Bengaluru", limit: 3 },
        },
      },
    });
    expect(searchRes.statusCode).toBe(200);
    const searchJson = searchRes.json() as {
      result: { content: Array<{ text: string }>; isError?: boolean };
    };
    expect(searchJson.result.isError).not.toBe(true);
    expect(searchJson.result.content[0]?.text).toContain("Bengaluru");

    // GET and DELETE return 405 in stateless mode after auth passes.
    const getRes = await app.inject({
      method: "GET",
      url: "/mcp",
      headers: { authorization: `Bearer ${evalToken}` },
    });
    expect(getRes.statusCode).toBe(405);

    const deleteRes = await app.inject({
      method: "DELETE",
      url: "/mcp",
      headers: { authorization: `Bearer ${evalToken}` },
    });
    expect(deleteRes.statusCode).toBe(405);

    await app.close();
  });
});
