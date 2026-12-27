"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api-client";
import type {
  DishSearchQueryParams,
  DishWithRestaurant,
  PaginationMeta,
} from "@/types/api";

export function useDishes(params: DishSearchQueryParams) {
  const [dishes, setDishes] = useState<DishWithRestaurant[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const paramsKey = JSON.stringify(params);

  const fetchDishes = useCallback(
    async (signal?: AbortSignal) => {
      setIsLoading(true);
      setError(null);
      try {
        const res = await api.dishes.search(
          JSON.parse(paramsKey) as DishSearchQueryParams,
          signal,
        );
        setDishes(res.data);
        setMeta(res.meta);
      } catch (err) {
        if (signal?.aborted) return;
        setError(
          err instanceof ApiError ? err.message : "Unable to load food items.",
        );
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false);
        }
      }
    },
    [paramsKey],
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchDishes(controller.signal);
    return () => controller.abort();
  }, [fetchDishes]);

  return { dishes, meta, isLoading, error, refetch: fetchDishes };
}
