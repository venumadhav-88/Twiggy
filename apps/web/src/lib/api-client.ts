import type {
  AdventureMode,
  TasteDnaUpdatePayload,
  TasteFeedbackType,
  TasteRecommendationsResponse,
  TasteSummary,
} from "@/types/taste-dna";
import type {
  ApiErrorEnvelope,
  ApiSuccessEnvelope,
  AppNotification,
  AuthResponse,
  AuthTokenPair,
  CartView,
  Diet,
  DishSearchQueryParams,
  DishWithRestaurant,
  MenuQueryParams,
  Order,
  OrderPreview,
  OrderStatus,
  OrderTracking,
  PaginationMeta,
  QuestsDashboard,
  Restaurant,
  UserQuest,
  RestaurantAvailability,
  RestaurantDetail,
  RestaurantQueryParams,
  SafeAddress,
  SafeProfile,
  SafeUserWithProfile,
} from "@/types/api";

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001"
).replace(/\/+$/, "");

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

// Access tokens are kept strictly in module memory (never localStorage/sessionStorage).
// Long-lived refresh tokens live in the backend HttpOnly cookie.
let inMemoryAccessToken: string | null = null;
let refreshInFlight: Promise<string | null> | null = null;
let authInvalidatedListener: (() => void) | null = null;

export function setAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function onAuthInvalidated(listener: (() => void) | null): void {
  authInvalidatedListener = listener;
}

async function parseJsonSafe(res: Response): Promise<unknown> {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

function toApiError(status: number, payload: unknown): ApiError {
  if (payload && typeof payload === "object") {
    const asEnvelope = payload as Partial<ApiErrorEnvelope> & {
      message?: string;
      code?: string;
      error?: string | { code?: string; message?: string; details?: unknown };
    };
    if (asEnvelope.error && typeof asEnvelope.error === "object") {
      return new ApiError(
        status,
        asEnvelope.error.code ?? `HTTP_${status}`,
        asEnvelope.error.message ?? "Request failed",
        asEnvelope.error.details,
      );
    }
    if (typeof asEnvelope.message === "string") {
      return new ApiError(
        status,
        asEnvelope.code ?? `HTTP_${status}`,
        asEnvelope.message,
      );
    }
  }
  return new ApiError(
    status,
    `HTTP_${status}`,
    status === 0
      ? "Unable to reach the Twiggy Genie server. Please check that the API is running."
      : `Request failed with status ${status}`,
  );
}

/**
 * Single-flight silent refresh using the HttpOnly refresh cookie.
 */
export async function refreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!res.ok) {
        inMemoryAccessToken = null;
        return null;
      }
      const payload = (await parseJsonSafe(res)) as { tokens?: AuthTokenPair } | null;
      const token = payload?.tokens?.accessToken ?? null;
      inMemoryAccessToken = token;
      return token;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  auth?: boolean;
  retryOnUnauthorized?: boolean;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const {
    body,
    auth = false,
    retryOnUnauthorized = auth,
    headers: customHeaders,
    ...init
  } = options;

  const headers = new Headers(customHeaders);
  if (body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (auth && inMemoryAccessToken) {
    headers.set("Authorization", `Bearer ${inMemoryAccessToken}`);
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers,
      credentials: "include",
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(
      0,
      "NETWORK_ERROR",
      "Unable to reach the Twiggy Genie API. Make sure the backend server is running.",
    );
  }

  if (res.status === 401 && retryOnUnauthorized) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      return apiRequest<T>(path, {
        ...options,
        retryOnUnauthorized: false,
      });
    }
    inMemoryAccessToken = null;
    authInvalidatedListener?.();
  }

  const payload = await parseJsonSafe(res);
  if (!res.ok) {
    throw toApiError(res.status, payload);
  }
  return payload as T;
}

function buildQuery(params: Record<string, string | number | boolean | undefined | null>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, String(value));
    }
  }
  const str = search.toString();
  return str ? `?${str}` : "";
}

export const api = {
  auth: {
    register: async (input: {
      fullName: string;
      email: string;
      password: string;
      phoneNumber?: string | null;
    }): Promise<AuthResponse> => {
      const data = await apiRequest<AuthResponse>("/api/auth/register", {
        method: "POST",
        body: input,
      });
      setAccessToken(data.tokens.accessToken);
      return data;
    },
    login: async (input: { email: string; password: string }): Promise<AuthResponse> => {
      const data = await apiRequest<AuthResponse>("/api/auth/login", {
        method: "POST",
        body: input,
      });
      setAccessToken(data.tokens.accessToken);
      return data;
    },
    logout: async (): Promise<void> => {
      try {
        await apiRequest<{ success: true }>("/api/auth/logout", {
          method: "POST",
          body: {},
        });
      } finally {
        setAccessToken(null);
      }
    },
    me: async (): Promise<SafeUserWithProfile> => {
      const res = await apiRequest<{ user: SafeUserWithProfile }>("/api/auth/me", {
        auth: true,
      });
      return res.user;
    },
  },

  profile: {
    get: async (): Promise<SafeProfile> => {
      const res = await apiRequest<{ profile: SafeProfile }>("/api/profile", {
        auth: true,
      });
      return res.profile;
    },
    update: async (input: {
      diet?: Diet;
      allergens?: string[];
      preferredCity?: string | null;
      budget?: number | null;
      spicePreference?: number | null;
    }): Promise<SafeProfile> => {
      const res = await apiRequest<{ profile: SafeProfile }>("/api/profile", {
        method: "PATCH",
        auth: true,
        body: input,
      });
      return res.profile;
    },
  },

  addresses: {
    list: async (): Promise<SafeAddress[]> => {
      const res = await apiRequest<{ addresses: SafeAddress[] }>("/api/addresses", {
        auth: true,
      });
      return res.addresses;
    },
    create: async (input: {
      label: "HOME" | "WORK" | "OTHER";
      recipientName: string;
      phoneNumber: string;
      addressLine1: string;
      addressLine2?: string | null;
      landmark?: string | null;
      city: string;
      state: string;
      postalCode: string;
      country: string;
      latitude?: number | null;
      longitude?: number | null;
      isDefault?: boolean;
    }): Promise<SafeAddress> => {
      const res = await apiRequest<{ address: SafeAddress }>("/api/addresses", {
        method: "POST",
        auth: true,
        body: input,
      });
      return res.address;
    },
    update: async (
      id: string,
      input: Partial<{
        label: "HOME" | "WORK" | "OTHER";
        recipientName: string;
        phoneNumber: string;
        addressLine1: string;
        addressLine2: string | null;
        landmark: string | null;
        city: string;
        state: string;
        postalCode: string;
        country: string;
        latitude: number | null;
        longitude: number | null;
        isDefault: boolean;
      }>,
    ): Promise<SafeAddress> => {
      const res = await apiRequest<{ address: SafeAddress }>(`/api/addresses/${id}`, {
        method: "PATCH",
        auth: true,
        body: input,
      });
      return res.address;
    },
    remove: async (id: string): Promise<void> => {
      await apiRequest<{ success: true }>(`/api/addresses/${id}`, {
        method: "DELETE",
        auth: true,
      });
    },
    setDefault: async (id: string): Promise<SafeAddress> => {
      const res = await apiRequest<{ address: SafeAddress }>(
        `/api/addresses/${id}/default`,
        {
          method: "PATCH",
          auth: true,
        },
      );
      return res.address;
    },
  },

  restaurants: {
    list: async (
      params: RestaurantQueryParams = {},
      signal?: AbortSignal,
    ): Promise<ApiSuccessEnvelope<Restaurant[], PaginationMeta>> => {
      const query = buildQuery({
        city: params.city,
        cuisine: params.cuisine,
        search: params.search,
        minRating: params.minRating,
        maxPriceBand: params.maxPriceBand,
        isOpen: params.isOpen,
        page: params.page ?? 1,
        limit: params.limit ?? 12,
        sortBy: params.sortBy ?? "rating",
        sortOrder: params.sortOrder ?? "desc",
      });
      return apiRequest<ApiSuccessEnvelope<Restaurant[], PaginationMeta>>(
        `/api/restaurants${query}`,
        { signal },
      );
    },
    getById: async (id: string, signal?: AbortSignal): Promise<RestaurantDetail> => {
      const res = await apiRequest<ApiSuccessEnvelope<RestaurantDetail>>(
        `/api/restaurants/${encodeURIComponent(id)}`,
        { signal },
      );
      return res.data;
    },
    availability: async (
      id: string,
      signal?: AbortSignal,
    ): Promise<RestaurantAvailability> => {
      const res = await apiRequest<ApiSuccessEnvelope<RestaurantAvailability>>(
        `/api/restaurants/${encodeURIComponent(id)}/availability`,
        { signal },
      );
      return res.data;
    },
    menu: async (
      id: string,
      params: MenuQueryParams = {},
      signal?: AbortSignal,
    ): Promise<
      ApiSuccessEnvelope<
        { restaurant: Restaurant; dishes: DishWithRestaurant[] },
        PaginationMeta
      >
    > => {
      const query = buildQuery({
        vegType: params.vegType,
        jainFriendly: params.jainFriendly,
        minPrice: params.minPrice,
        maxPrice: params.maxPrice,
        spiceLevel: params.spiceLevel,
        maxSpiceLevel: params.maxSpiceLevel,
        allergens:
          params.allergens && params.allergens.length > 0
            ? params.allergens.join(",")
            : undefined,
        search: params.search,
        page: params.page ?? 1,
        limit: params.limit ?? 25,
        sortBy: params.sortBy ?? "name",
        sortOrder: params.sortOrder ?? "asc",
      });
      return apiRequest(`/api/restaurants/${encodeURIComponent(id)}/menu${query}`, {
        signal,
      });
    },
  },

  dishes: {
    search: async (
      params: DishSearchQueryParams = {},
      signal?: AbortSignal,
    ): Promise<ApiSuccessEnvelope<DishWithRestaurant[], PaginationMeta>> => {
      const query = buildQuery({
        city: params.city,
        onlyOpen: params.onlyOpen,
        vegType: params.vegType,
        jainFriendly: params.jainFriendly,
        minPrice: params.minPrice,
        maxPrice: params.maxPrice,
        spiceLevel: params.spiceLevel,
        maxSpiceLevel: params.maxSpiceLevel,
        allergens:
          params.allergens && params.allergens.length > 0
            ? params.allergens.join(",")
            : undefined,
        search: params.search,
        page: params.page ?? 1,
        limit: params.limit ?? 18,
        sortBy: params.sortBy ?? "rating",
        sortOrder: params.sortOrder ?? "desc",
      });
      return apiRequest<ApiSuccessEnvelope<DishWithRestaurant[], PaginationMeta>>(
        `/api/dishes/search${query}`,
        { signal },
      );
    },
  },

  cart: {
    get: async (): Promise<CartView> => {
      const res = await apiRequest<ApiSuccessEnvelope<CartView>>("/api/cart", {
        auth: true,
      });
      return res.data;
    },
    addItem: async (dishId: string, quantity: number): Promise<CartView> => {
      const res = await apiRequest<ApiSuccessEnvelope<CartView>>("/api/cart/items", {
        method: "POST",
        auth: true,
        body: { dishId, quantity },
      });
      return res.data;
    },
    updateItem: async (itemId: string, quantity: number): Promise<CartView> => {
      const res = await apiRequest<ApiSuccessEnvelope<CartView>>(
        `/api/cart/items/${encodeURIComponent(itemId)}`,
        {
          method: "PATCH",
          auth: true,
          body: { quantity },
        },
      );
      return res.data;
    },
    removeItem: async (itemId: string): Promise<CartView> => {
      const res = await apiRequest<ApiSuccessEnvelope<CartView>>(
        `/api/cart/items/${encodeURIComponent(itemId)}`,
        {
          method: "DELETE",
          auth: true,
        },
      );
      return res.data;
    },
    clear: async (): Promise<CartView> => {
      const res = await apiRequest<ApiSuccessEnvelope<CartView>>("/api/cart", {
        method: "DELETE",
        auth: true,
      });
      return res.data;
    },
    replaceRestaurant: async (dishId: string, quantity: number): Promise<CartView> => {
      const res = await apiRequest<ApiSuccessEnvelope<CartView>>(
        "/api/cart/replace-restaurant",
        {
          method: "POST",
          auth: true,
          body: { dishId, quantity, confirmReplace: true },
        },
      );
      return res.data;
    },
  },

  orders: {
    preview: async (input: {
      addressId: string;
      specialInstructions?: string;
    }): Promise<OrderPreview> => {
      const res = await apiRequest<ApiSuccessEnvelope<OrderPreview>>(
        "/api/orders/preview",
        {
          method: "POST",
          auth: true,
          body: input,
        },
      );
      return res.data;
    },
    approveHighValue: async (
      confirmationId: string,
    ): Promise<{ approved: true; approvedAt: string; expiresAt: string; total: string }> => {
      const res = await apiRequest<
        ApiSuccessEnvelope<{
          approved: true;
          approvedAt: string;
          expiresAt: string;
          total: string;
        }>
      >(`/api/orders/${encodeURIComponent(confirmationId)}/approve-high-value`, {
        method: "POST",
        auth: true,
        body: { approved: true },
      });
      return res.data;
    },
    place: async (confirmationId: string): Promise<Order> => {
      const res = await apiRequest<ApiSuccessEnvelope<Order>>("/api/orders/place", {
        method: "POST",
        auth: true,
        body: { confirmationId },
      });
      return res.data;
    },
    list: async (
      params: { status?: OrderStatus; page?: number; limit?: number } = {},
      signal?: AbortSignal,
    ): Promise<ApiSuccessEnvelope<Order[], PaginationMeta>> => {
      const query = buildQuery({
        status: params.status,
        page: params.page ?? 1,
        limit: params.limit ?? 10,
      });
      return apiRequest<ApiSuccessEnvelope<Order[], PaginationMeta>>(
        `/api/orders${query}`,
        { auth: true, signal },
      );
    },
    getById: async (orderId: string, signal?: AbortSignal): Promise<Order> => {
      const res = await apiRequest<ApiSuccessEnvelope<Order>>(
        `/api/orders/${encodeURIComponent(orderId)}`,
        { auth: true, signal },
      );
      return res.data;
    },
    track: async (orderId: string, signal?: AbortSignal): Promise<OrderTracking> => {
      const res = await apiRequest<ApiSuccessEnvelope<OrderTracking>>(
        `/api/orders/${encodeURIComponent(orderId)}/track`,
        { auth: true, signal },
      );
      return res.data;
    },
    cancel: async (orderId: string, reason: string): Promise<Order> => {
      const res = await apiRequest<ApiSuccessEnvelope<Order>>(
        `/api/orders/${encodeURIComponent(orderId)}/cancel`,
        {
          method: "POST",
          auth: true,
          body: { reason },
        },
      );
      return res.data;
    },
    openEventsStream: async (orderId: string, signal: AbortSignal): Promise<Response> => {
      const url = `${API_BASE_URL}/api/orders/${encodeURIComponent(orderId)}/events`;
      const send = async (token: string | null) =>
        fetch(url, {
          method: "GET",
          credentials: "include",
          signal,
          headers: {
            Accept: "text/event-stream",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        });

      let res = await send(getAccessToken());
      if (res.status === 401) {
        const refreshed = await refreshAccessToken();
        if (refreshed) {
          res = await send(refreshed);
        } else {
          setAccessToken(null);
          authInvalidatedListener?.();
        }
      }
      if (!res.ok) {
        const payload = await parseJsonSafe(res);
        throw toApiError(res.status, payload);
      }
      return res;
    },
  },

  notifications: {
    list: async (
      params: { page?: number; limit?: number } = {},
      signal?: AbortSignal,
    ): Promise<
      ApiSuccessEnvelope<
        { notifications: AppNotification[]; unreadCount: number },
        PaginationMeta & { unreadCount: number }
      >
    > => {
      const query = buildQuery({
        page: params.page ?? 1,
        limit: params.limit ?? 20,
      });
      return apiRequest(`/api/notifications${query}`, { auth: true, signal });
    },
    markRead: async (notificationId: string): Promise<AppNotification> => {
      const res = await apiRequest<ApiSuccessEnvelope<{ notification: AppNotification }>>(
        `/api/notifications/${encodeURIComponent(notificationId)}/read`,
        { method: "PATCH", auth: true },
      );
      return res.data.notification;
    },
    markAllRead: async (): Promise<{ updatedCount: number }> => {
      const res = await apiRequest<ApiSuccessEnvelope<{ updatedCount: number }>>(
        "/api/notifications/read-all",
        { method: "PATCH", auth: true },
      );
      return res.data;
    },
  },

  chat: {
    listConversations: async (
      params: { page?: number; limit?: number } = {},
      signal?: AbortSignal,
    ) => {
      const query = buildQuery({
        page: params.page ?? 1,
        limit: params.limit ?? 30,
      });
      return apiRequest<
        ApiSuccessEnvelope<
          Array<{
            id: string;
            title: string;
            contextState: Record<string, unknown> | null;
            createdAt: string;
            updatedAt: string;
          }>,
          PaginationMeta
        >
      >(`/api/chat/conversations${query}`, { auth: true, signal });
    },
    getConversation: async (id: string, signal?: AbortSignal) => {
      const res = await apiRequest<
        ApiSuccessEnvelope<{
          conversation: {
            id: string;
            title: string;
            contextState: Record<string, unknown> | null;
            createdAt: string;
            updatedAt: string;
          };
          messages: Array<{
            id: string;
            role: "USER" | "ASSISTANT" | "TOOL";
            content: string;
            metadata: Record<string, unknown> | null;
            createdAt: string;
          }>;
        }>
      >(`/api/chat/conversations/${encodeURIComponent(id)}`, { auth: true, signal });
      return res.data;
    },
    deleteConversation: async (id: string): Promise<void> => {
      await apiRequest<ApiSuccessEnvelope<{ success: true }>>(
        `/api/chat/conversations/${encodeURIComponent(id)}`,
        { method: "DELETE", auth: true },
      );
    },
    openStream: async (input: {
      conversationId?: string;
      message: string;
      signal: AbortSignal;
    }): Promise<Response> => {
      const send = async (token: string | null) =>
        fetch(`${API_BASE_URL}/api/chat`, {
          method: "POST",
          credentials: "include",
          signal: input.signal,
          headers: {
            "Content-Type": "application/json",
            Accept: "text/event-stream",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            ...(input.conversationId ? { conversationId: input.conversationId } : {}),
            message: input.message,
          }),
        });

      let res = await send(getAccessToken());
      if (res.status === 401) {
        const refreshed = await refreshAccessToken();
        if (refreshed) {
          res = await send(refreshed);
        } else {
          setAccessToken(null);
          authInvalidatedListener?.();
        }
      }
      if (!res.ok) {
        const payload = await parseJsonSafe(res);
        throw toApiError(res.status, payload);
      }
      return res;
    },
  },

  tasteDna: {
    get: async (): Promise<TasteSummary> => {
      const res = await apiRequest<ApiSuccessEnvelope<TasteSummary>>(
        "/api/taste-dna",
        { auth: true },
      );
      return res.data;
    },
    update: async (payload: TasteDnaUpdatePayload): Promise<TasteSummary> => {
      const res = await apiRequest<ApiSuccessEnvelope<TasteSummary>>(
        "/api/taste-dna",
        { method: "PUT", auth: true, body: payload },
      );
      return res.data;
    },
    setAdventureMode: async (adventureMode: AdventureMode): Promise<TasteSummary> => {
      const res = await apiRequest<ApiSuccessEnvelope<TasteSummary>>(
        "/api/taste-dna/adventure-mode",
        { method: "PATCH", auth: true, body: { adventureMode } },
      );
      return res.data;
    },
    recommendations: async (params?: {
      city?: string;
      limit?: number;
      onlyOpen?: boolean;
      maxPrice?: number;
      adventureMode?: AdventureMode;
    }): Promise<TasteRecommendationsResponse> => {
      const query = buildQuery({
        city: params?.city,
        limit: params?.limit ?? 9,
        onlyOpen: params?.onlyOpen,
        maxPrice: params?.maxPrice,
        adventureMode: params?.adventureMode,
      });
      const res = await apiRequest<ApiSuccessEnvelope<TasteRecommendationsResponse>>(
        `/api/taste-dna/recommendations${query}`,
        { auth: true },
      );
      return res.data;
    },
    recordFeedback: async (input: {
      dishId: string;
      feedbackType: TasteFeedbackType;
      rating?: number | null;
      source?: string;
    }): Promise<{ summary: TasteSummary }> => {
      const res = await apiRequest<ApiSuccessEnvelope<{ summary: TasteSummary }>>(
        "/api/taste-dna/feedback",
        { method: "POST", auth: true, body: input },
      );
      return res.data;
    },
    removeFeedback: async (id: string): Promise<TasteSummary> => {
      const res = await apiRequest<ApiSuccessEnvelope<TasteSummary>>(
        `/api/taste-dna/feedback/${encodeURIComponent(id)}`,
        { method: "DELETE", auth: true },
      );
      return res.data;
    },
    reset: async (): Promise<TasteSummary> => {
      const res = await apiRequest<ApiSuccessEnvelope<TasteSummary>>(
        "/api/taste-dna/reset",
        { method: "POST", auth: true },
      );
      return res.data;
    },
  },

  quests: {
    dashboard: async (): Promise<QuestsDashboard> => {
      const res = await apiRequest<ApiSuccessEnvelope<QuestsDashboard>>(
        "/api/quests",
        { auth: true },
      );
      return res.data;
    },
    generate: async (body: { budgetInr?: number; includeAiCopy?: boolean } = {}): Promise<QuestsDashboard> => {
      const res = await apiRequest<ApiSuccessEnvelope<QuestsDashboard>>(
        "/api/quests/generate",
        { method: "POST", auth: true, body },
      );
      return res.data;
    },
    createBudgetChallenge: async (budgetInr: number): Promise<UserQuest> => {
      const res = await apiRequest<ApiSuccessEnvelope<UserQuest>>(
        "/api/quests/budget-challenge",
        { method: "POST", auth: true, body: { budgetInr } },
      );
      return res.data;
    },
    claim: async (questId: string) => {
      const res = await apiRequest<
        ApiSuccessEnvelope<{ claimed: boolean; xpAwarded: number }>
      >(`/api/quests/${encodeURIComponent(questId)}/claim`, {
        method: "POST",
        auth: true,
      });
      return res.data;
    },
  },

  admin: {
    overview: async () => {
      const res = await apiRequest<ApiSuccessEnvelope<Record<string, unknown>>>(
        "/api/admin/overview",
        { auth: true },
      );
      return res.data;
    },
    users: async (params: { search?: string; role?: string; page?: number; limit?: number } = {}) => {
      const query = buildQuery(params);
      return apiRequest<ApiSuccessEnvelope<Array<Record<string, unknown>>, PaginationMeta>>(
        `/api/admin/users${query}`,
        { auth: true },
      );
    },
    updateUser: async (id: string, body: Record<string, unknown>) => {
      const res = await apiRequest<ApiSuccessEnvelope<Record<string, unknown>>>(
        `/api/admin/users/${encodeURIComponent(id)}`,
        { method: "PATCH", auth: true, body },
      );
      return res.data;
    },
    restaurants: async (params: { search?: string; city?: string; isOpen?: string; page?: number; limit?: number } = {}) => {
      const query = buildQuery(params);
      return apiRequest<ApiSuccessEnvelope<Array<Record<string, unknown>>, PaginationMeta>>(
        `/api/admin/restaurants${query}`,
        { auth: true },
      );
    },
    createRestaurant: async (body: Record<string, unknown>) => {
      const res = await apiRequest<ApiSuccessEnvelope<Record<string, unknown>>>(
        "/api/admin/restaurants",
        { method: "POST", auth: true, body },
      );
      return res.data;
    },
    updateRestaurant: async (id: string, body: Record<string, unknown>) => {
      const res = await apiRequest<ApiSuccessEnvelope<Record<string, unknown>>>(
        `/api/admin/restaurants/${encodeURIComponent(id)}`,
        { method: "PATCH", auth: true, body },
      );
      return res.data;
    },
    deleteRestaurant: async (id: string) => {
      const res = await apiRequest<ApiSuccessEnvelope<Record<string, unknown>>>(
        `/api/admin/restaurants/${encodeURIComponent(id)}`,
        { method: "DELETE", auth: true },
      );
      return res.data;
    },
    assignOwner: async (restaurantId: string, body: { email: string; fullName: string; password: string; phoneNumber?: string }) => {
      const res = await apiRequest<ApiSuccessEnvelope<Record<string, unknown>>>(
        `/api/admin/restaurants/${encodeURIComponent(restaurantId)}/owner`,
        { method: "POST", auth: true, body },
      );
      return res.data;
    },
    dishes: async (params: { search?: string; restaurantId?: string; vegType?: string; page?: number; limit?: number } = {}) => {
      const query = buildQuery(params);
      return apiRequest<ApiSuccessEnvelope<Array<Record<string, unknown>>, PaginationMeta>>(
        `/api/admin/dishes${query}`,
        { auth: true },
      );
    },
    createDish: async (body: Record<string, unknown>) => {
      const res = await apiRequest<ApiSuccessEnvelope<Record<string, unknown>>>(
        "/api/admin/dishes",
        { method: "POST", auth: true, body },
      );
      return res.data;
    },
    updateDish: async (id: string, body: Record<string, unknown>) => {
      const res = await apiRequest<ApiSuccessEnvelope<Record<string, unknown>>>(
        `/api/admin/dishes/${encodeURIComponent(id)}`,
        { method: "PATCH", auth: true, body },
      );
      return res.data;
    },
    deleteDish: async (id: string) => {
      const res = await apiRequest<ApiSuccessEnvelope<Record<string, unknown>>>(
        `/api/admin/dishes/${encodeURIComponent(id)}`,
        { method: "DELETE", auth: true },
      );
      return res.data;
    },
    orders: async (params: { status?: string; search?: string; page?: number; limit?: number } = {}) => {
      const query = buildQuery(params);
      return apiRequest<ApiSuccessEnvelope<Array<Record<string, unknown>>, PaginationMeta>>(
        `/api/admin/orders${query}`,
        { auth: true },
      );
    },
    updateOrderStatus: async (id: string, status: string, reason?: string) => {
      const res = await apiRequest<ApiSuccessEnvelope<Record<string, unknown>>>(
        `/api/admin/orders/${encodeURIComponent(id)}/status`,
        { method: "PATCH", auth: true, body: { status, ...(reason ? { reason } : {}) } },
      );
      return res.data;
    },
    insights: async () => {
      const res = await apiRequest<ApiSuccessEnvelope<Record<string, unknown>>>(
        "/api/admin/insights",
        { auth: true },
      );
      return res.data;
    },
  },

  partner: {
    dashboard: async () => {
      const res = await apiRequest<ApiSuccessEnvelope<Record<string, unknown>>>(
        "/api/partner/dashboard",
        { auth: true },
      );
      return res.data;
    },
    updateRestaurant: async (body: Record<string, unknown>) => {
      const res = await apiRequest<ApiSuccessEnvelope<Record<string, unknown>>>(
        "/api/partner/restaurant",
        { method: "PATCH", auth: true, body },
      );
      return res.data;
    },
    dishes: async () => {
      const res = await apiRequest<ApiSuccessEnvelope<Array<Record<string, unknown>>>>(
        "/api/partner/dishes",
        { auth: true },
      );
      return res.data;
    },
    createDish: async (body: Record<string, unknown>) => {
      const res = await apiRequest<ApiSuccessEnvelope<Record<string, unknown>>>(
        "/api/partner/dishes",
        { method: "POST", auth: true, body },
      );
      return res.data;
    },
    updateDish: async (id: string, body: Record<string, unknown>) => {
      const res = await apiRequest<ApiSuccessEnvelope<Record<string, unknown>>>(
        `/api/partner/dishes/${encodeURIComponent(id)}`,
        { method: "PATCH", auth: true, body },
      );
      return res.data;
    },
    deleteDish: async (id: string) => {
      const res = await apiRequest<ApiSuccessEnvelope<Record<string, unknown>>>(
        `/api/partner/dishes/${encodeURIComponent(id)}`,
        { method: "DELETE", auth: true },
      );
      return res.data;
    },
    orders: async () => {
      const res = await apiRequest<ApiSuccessEnvelope<Array<Record<string, unknown>>>>(
        "/api/partner/orders",
        { auth: true },
      );
      return res.data;
    },
    updateOrderStatus: async (id: string, status: string, reason?: string) => {
      const res = await apiRequest<ApiSuccessEnvelope<Record<string, unknown>>>(
        `/api/partner/orders/${encodeURIComponent(id)}/status`,
        { method: "PATCH", auth: true, body: { status, ...(reason ? { reason } : {}) } },
      );
      return res.data;
    },
  },
};
