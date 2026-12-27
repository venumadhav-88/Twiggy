"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Activity,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Dna,
  Edit3,
  KeyRound,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Store,
  Trash2,
  Users,
  UtensilsCrossed,
  XCircle,
} from "lucide-react";
import { TG_SPRING } from "@/components/animation/motion-primitives";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FieldLabel, Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/use-auth";
import { api, ApiError } from "@/lib/api-client";
import { formatInr } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import { useToast } from "@/providers/toast-provider";
import type { OrderStatus, VegType } from "@/types/api";

type AdminTab =
  | "overview"
  | "users"
  | "restaurants"
  | "dishes"
  | "orders"
  | "insights";

interface AdminOverview {
  kpis: {
    totalUsers: number;
    customerUsers: number;
    restaurantUsers: number;
    totalRestaurants: number;
    openRestaurants: number;
    totalDishes: number;
    totalOrders: number;
    activeOrders: number;
    deliveredOrders: number;
    cancelledOrders: number;
    totalRevenue: string;
    tasteProfiles: number;
    feedbackCount: number;
    evalIntents: number;
  };
  cities: Array<{ city: string; count: number }>;
  ordersByStatus: Array<{ status: string; count: number }>;
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    status: OrderStatus;
    total: string;
    placedAt: string;
    customerName: string;
    customerEmail: string;
    restaurantName: string;
    restaurantCity: string;
    itemCount: number;
  }>;
}

interface AdminUserRow {
  id: string;
  email: string;
  fullName: string;
  phoneNumber: string | null;
  role: "USER" | "RESTAURANT" | "ADMIN";
  isActive: boolean;
  isEvaluationUser: boolean;
  managedRestaurant: { id: string; name: string; city: string } | null;
  diet: string | null;
  preferredCity: string | null;
  orderCount: number;
  lastLoginAt: string | null;
  createdAt: string;
}

interface AdminRestaurantRow {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  rating: string;
  isOpen: boolean;
  priceBand: number;
  openHours: { raw?: string; open?: string; close?: string } | null;
  dishCount: number;
  orderCount: number;
  owners: Array<{ id: string; email: string; fullName: string; isActive: boolean }>;
}

interface AdminDishRow {
  id: string;
  restaurantId: string;
  name: string;
  vegType: VegType;
  jainFriendly: boolean;
  spiceLevel: number;
  allergens: string[];
  price: string;
  prepMinutes: number;
  rating: string;
  restaurant: { id: string; name: string; city: string; cuisine: string };
}

interface AdminOrderRow {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  subtotal: string;
  total: string;
  placedAt: string;
  customer: { id: string; fullName: string; email: string };
  restaurant: { id: string; name: string; city: string };
  items: Array<{ dishName: string; quantity: number; subtotal: string }>;
}

interface AdminInsights {
  adventureModes: Array<{ mode: string; count: number }>;
  topCuisines: Array<{ cuisine: string; users: number; avgScore: number }>;
  totalFeedback: number;
  evaluationIntents: Array<{
    id: string;
    requestText: string;
    profile: Record<string, unknown> | null;
  }>;
}

const TABS: Array<{
  id: AdminTab;
  label: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
}> = [
  { id: "overview", label: "Overview", icon: BarChart3 },
  { id: "users", label: "Users", icon: Users },
  { id: "restaurants", label: "Restaurants", icon: Store },
  { id: "dishes", label: "Dishes", icon: UtensilsCrossed },
  { id: "orders", label: "Orders", icon: ClipboardList },
  { id: "insights", label: "Insights & Eval", icon: Dna },
];

const STATUS_TONE: Record<OrderStatus, "neutral" | "primary" | "accent" | "success" | "warning" | "error" | "info"> = {
  PLACED: "info",
  ACCEPTED: "primary",
  PREPARING: "warning",
  OUT_FOR_DELIVERY: "accent",
  DELIVERED: "success",
  CANCELLED: "error",
};

const NEXT_STATUS: Partial<Record<OrderStatus, { status: OrderStatus; label: string }>> = {
  PLACED: { status: "ACCEPTED", label: "Accept" },
  ACCEPTED: { status: "PREPARING", label: "Start Preparing" },
  PREPARING: { status: "OUT_FOR_DELIVERY", label: "Out for Delivery" },
  OUT_FOR_DELIVERY: { status: "DELIVERED", label: "Mark Delivered" },
};

const CITIES = ["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Chennai", "Pune"];

export default function AdminPortalPage() {
  const { user, isLoading: authLoading } = useAuth();
  const { notify } = useToast();

  const [tab, setTab] = useState<AdminTab>("overview");
  const [loading, setLoading] = useState(false);

  // Overview
  const [overview, setOverview] = useState<AdminOverview | null>(null);

  // Users
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState("");

  // Restaurants
  const [restaurants, setRestaurants] = useState<AdminRestaurantRow[]>([]);
  const [restSearch, setRestSearch] = useState("");
  const [restCityFilter, setRestCityFilter] = useState("");
  const [createRestOpen, setCreateRestOpen] = useState(false);
  const [restForm, setRestForm] = useState({
    id: "",
    name: "",
    city: "Bengaluru",
    cuisine: "Indian",
    description: "",
    openHoursRaw: "09:00-22:30",
    priceBand: 2,
    rating: 4.3,
  });

  // Assign Partner Owner Dialog
  const [ownerTarget, setOwnerTarget] = useState<AdminRestaurantRow | null>(null);
  const [ownerForm, setOwnerForm] = useState({
    fullName: "",
    email: "",
    password: "",
    phoneNumber: "",
  });

  // Dishes
  const [dishes, setDishes] = useState<AdminDishRow[]>([]);
  const [dishSearch, setDishSearch] = useState("");
  const [dishVegFilter, setDishVegFilter] = useState("");
  const [createDishOpen, setCreateDishOpen] = useState(false);
  const [editDish, setEditDish] = useState<AdminDishRow | null>(null);
  const [dishForm, setDishForm] = useState({
    id: "",
    restaurantId: "R001",
    name: "",
    vegType: "veg" as VegType,
    jainFriendly: false,
    spiceLevel: 2,
    allergens: "",
    price: "249",
    prepMinutes: 20,
  });

  // Orders
  const [orders, setOrders] = useState<AdminOrderRow[]>([]);
  const [orderSearch, setOrderSearch] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState("");

  // Insights
  const [insights, setInsights] = useState<AdminInsights | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.admin.overview();
      setOverview(data as unknown as AdminOverview);
    } catch (err) {
      notify({
        tone: "error",
        title: "Failed to load overview",
        description: err instanceof ApiError ? err.message : "Check API connection.",
      });
    } finally {
      setLoading(false);
    }
  }, [notify]);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.admin.users({
        ...(userSearch.trim() ? { search: userSearch.trim() } : {}),
        ...(userRoleFilter ? { role: userRoleFilter } : {}),
        limit: 50,
      });
      setUsers(res.data as unknown as AdminUserRow[]);
    } catch (err) {
      notify({
        tone: "error",
        title: "Failed to load users",
        description: err instanceof ApiError ? err.message : undefined,
      });
    } finally {
      setLoading(false);
    }
  }, [notify, userRoleFilter, userSearch]);

  const loadRestaurants = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.admin.restaurants({
        ...(restSearch.trim() ? { search: restSearch.trim() } : {}),
        ...(restCityFilter ? { city: restCityFilter } : {}),
        limit: 120,
      });
      setRestaurants(res.data as unknown as AdminRestaurantRow[]);
    } catch (err) {
      notify({
        tone: "error",
        title: "Failed to load restaurants",
        description: err instanceof ApiError ? err.message : undefined,
      });
    } finally {
      setLoading(false);
    }
  }, [notify, restCityFilter, restSearch]);

  const loadDishes = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.admin.dishes({
        ...(dishSearch.trim() ? { search: dishSearch.trim() } : {}),
        ...(dishVegFilter ? { vegType: dishVegFilter } : {}),
        limit: 50,
      });
      setDishes(res.data as unknown as AdminDishRow[]);
    } catch (err) {
      notify({
        tone: "error",
        title: "Failed to load dishes",
        description: err instanceof ApiError ? err.message : undefined,
      });
    } finally {
      setLoading(false);
    }
  }, [dishSearch, dishVegFilter, notify]);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.admin.orders({
        ...(orderSearch.trim() ? { search: orderSearch.trim() } : {}),
        ...(orderStatusFilter ? { status: orderStatusFilter } : {}),
        limit: 50,
      });
      setOrders(res.data as unknown as AdminOrderRow[]);
    } catch (err) {
      notify({
        tone: "error",
        title: "Failed to load orders",
        description: err instanceof ApiError ? err.message : undefined,
      });
    } finally {
      setLoading(false);
    }
  }, [notify, orderSearch, orderStatusFilter]);

  const loadInsights = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.admin.insights();
      setInsights(data as unknown as AdminInsights);
    } catch (err) {
      notify({
        tone: "error",
        title: "Failed to load insights",
        description: err instanceof ApiError ? err.message : undefined,
      });
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    if (authLoading || user?.role !== "ADMIN") return;
    if (tab === "overview") void loadOverview();
    if (tab === "users") void loadUsers();
    if (tab === "restaurants") void loadRestaurants();
    if (tab === "dishes") void loadDishes();
    if (tab === "orders") void loadOrders();
    if (tab === "insights") void loadInsights();
  }, [authLoading, user, tab, loadOverview, loadUsers, loadRestaurants, loadDishes, loadOrders, loadInsights]);

  if (authLoading) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-4xl items-center justify-center px-4">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!user || user.role !== "ADMIN") {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <div className="rounded-2xl border border-border-strong bg-surface p-8 shadow-[var(--tg-shadow-sm)]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-error-soft text-error">
            <ShieldAlert className="h-6 w-6" aria-hidden={true} />
          </div>
          <h1 className="mt-4 font-display text-2xl font-semibold text-foreground">
            Administrator access required
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            The Admin Control Center is restricted to the single Twiggy Genie administrator account.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/login?role=ADMIN" className={buttonVariants({ variant: "primary" })}>
              Admin Sign In
            </Link>
            <Link href="/" className={buttonVariants({ variant: "outline" })}>
              Return Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  async function handleToggleUserActive(u: AdminUserRow) {
    try {
      await api.admin.updateUser(u.id, { isActive: !u.isActive });
      notify({
        tone: "success",
        title: u.isActive ? `Deactivated ${u.email}` : `Activated ${u.email}`,
      });
      await loadUsers();
    } catch (err) {
      notify({
        tone: "error",
        title: "Could not update user",
        description: err instanceof ApiError ? err.message : undefined,
      });
    }
  }

  async function handleToggleRestaurantOpen(r: AdminRestaurantRow) {
    try {
      await api.admin.updateRestaurant(r.id, { isOpen: !r.isOpen });
      notify({
        tone: "success",
        title: `${r.name} is now ${!r.isOpen ? "OPEN" : "CLOSED"}`,
      });
      await loadRestaurants();
    } catch (err) {
      notify({
        tone: "error",
        title: "Failed to toggle availability",
        description: err instanceof ApiError ? err.message : undefined,
      });
    }
  }

  async function handleCreateRestaurant(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.admin.createRestaurant({
        id: restForm.id.trim().toUpperCase(),
        name: restForm.name.trim(),
        city: restForm.city,
        cuisine: restForm.cuisine.trim(),
        description: restForm.description.trim(),
        openHoursRaw: restForm.openHoursRaw.trim(),
        priceBand: Number(restForm.priceBand),
        rating: Number(restForm.rating),
        isOpen: true,
      });
      notify({ tone: "success", title: "Restaurant created" });
      setCreateRestOpen(false);
      setRestForm({
        id: "",
        name: "",
        city: "Bengaluru",
        cuisine: "Indian",
        description: "",
        openHoursRaw: "09:00-22:30",
        priceBand: 2,
        rating: 4.3,
      });
      await loadRestaurants();
    } catch (err) {
      notify({
        tone: "error",
        title: "Could not create restaurant",
        description: err instanceof ApiError ? err.message : undefined,
      });
    }
  }

  async function handleDeleteRestaurant(r: AdminRestaurantRow) {
    if (!window.confirm(`Delete "${r.name}" (${r.id}) and all its dishes?`)) return;
    try {
      await api.admin.deleteRestaurant(r.id);
      notify({ tone: "success", title: `Deleted ${r.name}` });
      await loadRestaurants();
    } catch (err) {
      notify({
        tone: "error",
        title: "Delete blocked",
        description: err instanceof ApiError ? err.message : "Restaurant may have existing orders.",
      });
    }
  }

  async function handleAssignOwner(e: React.FormEvent) {
    e.preventDefault();
    if (!ownerTarget) return;
    try {
      await api.admin.assignOwner(ownerTarget.id, {
        fullName: ownerForm.fullName.trim(),
        email: ownerForm.email.trim(),
        password: ownerForm.password,
        ...(ownerForm.phoneNumber.trim() ? { phoneNumber: ownerForm.phoneNumber.trim() } : {}),
      });
      notify({
        tone: "success",
        title: "Partner login ready",
        description: `${ownerForm.email} can now sign in under Restaurant Portal for ${ownerTarget.name}.`,
      });
      setOwnerTarget(null);
      setOwnerForm({ fullName: "", email: "", password: "", phoneNumber: "" });
      await loadRestaurants();
    } catch (err) {
      notify({
        tone: "error",
        title: "Failed to assign partner login",
        description: err instanceof ApiError ? err.message : undefined,
      });
    }
  }

  async function handleSaveDish(e: React.FormEvent) {
    e.preventDefault();
    const allergens = dishForm.allergens
      .split(",")
      .map((a) => a.trim().toLowerCase())
      .filter(Boolean);
    try {
      if (editDish) {
        await api.admin.updateDish(editDish.id, {
          name: dishForm.name.trim(),
          vegType: dishForm.vegType,
          jainFriendly: dishForm.jainFriendly,
          spiceLevel: Number(dishForm.spiceLevel),
          allergens,
          price: Number(dishForm.price),
          prepMinutes: Number(dishForm.prepMinutes),
        });
        notify({ tone: "success", title: `Updated ${dishForm.name}` });
        setEditDish(null);
      } else {
        await api.admin.createDish({
          id: dishForm.id.trim().toUpperCase(),
          restaurantId: dishForm.restaurantId.trim().toUpperCase(),
          name: dishForm.name.trim(),
          vegType: dishForm.vegType,
          jainFriendly: dishForm.jainFriendly,
          spiceLevel: Number(dishForm.spiceLevel),
          allergens,
          price: Number(dishForm.price),
          prepMinutes: Number(dishForm.prepMinutes),
        });
        notify({ tone: "success", title: `Created ${dishForm.name}` });
        setCreateDishOpen(false);
      }
      await loadDishes();
    } catch (err) {
      notify({
        tone: "error",
        title: "Could not save dish",
        description: err instanceof ApiError ? err.message : undefined,
      });
    }
  }

  async function handleDeleteDish(d: AdminDishRow) {
    if (!window.confirm(`Delete dish "${d.name}" (${d.id})?`)) return;
    try {
      await api.admin.deleteDish(d.id);
      notify({ tone: "success", title: `Deleted ${d.name}` });
      await loadDishes();
    } catch (err) {
      notify({
        tone: "error",
        title: "Could not delete dish",
        description: err instanceof ApiError ? err.message : undefined,
      });
    }
  }

  async function handleOrderStatus(orderId: string, status: OrderStatus) {
    try {
      await api.admin.updateOrderStatus(orderId, status);
      notify({ tone: "success", title: `Order updated to ${status}` });
      await loadOrders();
    } catch (err) {
      notify({
        tone: "error",
        title: "Status update failed",
        description: err instanceof ApiError ? err.message : undefined,
      });
    }
  }

  const maxStatusCount = Math.max(
    1,
    ...(overview?.ordersByStatus.map((s) => s.count) ?? [1]),
  );
  const maxCityCount = Math.max(
    1,
    ...(overview?.cities.map((c) => c.count) ?? [1]),
  );

  return (
    <div className="mx-auto max-w-[var(--tg-container-max)] px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Badge tone="primary">
              <ShieldCheck className="h-3 w-3" aria-hidden={true} />
              Single-Owner Admin Portal
            </Badge>
            <span className="text-xs text-muted-foreground">{user.email}</span>
          </div>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Platform Control Center
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage users, restaurant partner logins, menus, live orders, Taste DNA insights, and evaluation intents.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            if (tab === "overview") void loadOverview();
            if (tab === "users") void loadUsers();
            if (tab === "restaurants") void loadRestaurants();
            if (tab === "dishes") void loadDishes();
            if (tab === "orders") void loadOrders();
            if (tab === "insights") void loadInsights();
          }}
        >
          <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} aria-hidden={true} />
          Refresh
        </Button>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex gap-1 overflow-x-auto rounded-xl border border-border bg-surface-muted p-1">
        {TABS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                "relative flex shrink-0 items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors",
                active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {active ? (
                <motion.span
                  layoutId="admin-active-tab"
                  transition={TG_SPRING}
                  className="absolute inset-0 rounded-lg border border-border-strong bg-surface shadow-[var(--tg-shadow-xs)]"
                  aria-hidden={true}
                />
              ) : null}
              <Icon className="relative z-10 h-4 w-4" aria-hidden={true} />
              <span className="relative z-10">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* OVERVIEW TAB */}
      {tab === "overview" && overview ? (
        <div className="mt-6 space-y-6">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {[
              { label: "Total Revenue", value: formatInr(overview.kpis.totalRevenue), sub: `${overview.kpis.deliveredOrders} delivered` },
              { label: "Total Orders", value: overview.kpis.totalOrders, sub: `${overview.kpis.activeOrders} active now` },
              { label: "Restaurants", value: `${overview.kpis.openRestaurants}/${overview.kpis.totalRestaurants}`, sub: "Open right now" },
              { label: "Dishes", value: overview.kpis.totalDishes.toLocaleString("en-IN"), sub: "Across 6 cities" },
              { label: "Customers", value: overview.kpis.customerUsers, sub: `${overview.kpis.totalUsers} total accounts` },
              { label: "Restaurant Partners", value: overview.kpis.restaurantUsers, sub: "Linked owners" },
              { label: "Taste DNA Profiles", value: overview.kpis.tasteProfiles, sub: `${overview.kpis.feedbackCount} signals` },
              { label: "Eval Intents", value: overview.kpis.evalIntents, sub: "Loaded in DB" },
            ].map((kpi) => (
              <div key={kpi.label} className="rounded-xl border border-border bg-surface p-5">
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  {kpi.label}
                </p>
                <p className="mt-2 font-display text-2xl font-semibold text-foreground sm:text-3xl">
                  {kpi.value}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">{kpi.sub}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-border bg-surface p-5">
              <h2 className="font-display text-lg font-semibold text-foreground">Orders by status</h2>
              <div className="mt-4 space-y-3">
                {overview.ordersByStatus.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No orders placed yet.</p>
                ) : (
                  overview.ordersByStatus.map((row) => (
                    <div key={row.status} className="space-y-1">
                      <div className="flex items-center justify-between text-xs font-medium">
                        <span>{row.status.replaceAll("_", " ")}</span>
                        <span>{row.count}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-surface-muted">
                        <div
                          className="h-full rounded-full bg-primary transition-all"
                          style={{ width: `${Math.round((row.count / maxStatusCount) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-xl border border-border bg-surface p-5">
              <h2 className="font-display text-lg font-semibold text-foreground">Restaurants by city</h2>
              <div className="mt-4 space-y-3">
                {overview.cities.map((row) => (
                  <div key={row.city} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-medium">
                      <span>{row.city}</span>
                      <span>{row.count} kitchens</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-surface-muted">
                      <div
                        className="h-full rounded-full bg-accent transition-all"
                        style={{ width: `${Math.round((row.count / maxCityCount) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-surface p-5">
            <h2 className="font-display text-lg font-semibold text-foreground">Recent orders</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-4">Order</th>
                    <th className="py-2 pr-4">Customer</th>
                    <th className="py-2 pr-4">Restaurant</th>
                    <th className="py-2 pr-4">Items</th>
                    <th className="py-2 pr-4">Total</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {overview.recentOrders.map((o) => (
                    <tr key={o.id}>
                      <td className="py-3 pr-4 font-mono text-xs font-semibold">{o.orderNumber}</td>
                      <td className="py-3 pr-4">
                        <div className="font-medium text-foreground">{o.customerName}</div>
                        <div className="text-xs text-muted-foreground">{o.customerEmail}</div>
                      </td>
                      <td className="py-3 pr-4">
                        <div className="text-foreground">{o.restaurantName}</div>
                        <div className="text-xs text-muted-foreground">{o.restaurantCity}</div>
                      </td>
                      <td className="py-3 pr-4 text-muted-foreground">{o.itemCount}</td>
                      <td className="py-3 pr-4 font-semibold">{formatInr(o.total)}</td>
                      <td className="py-3">
                        <Badge tone={STATUS_TONE[o.status]}>{o.status.replaceAll("_", " ")}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}

      {/* USERS TAB */}
      {tab === "users" ? (
        <div className="mt-6 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden={true} />
              <Input
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search by name or email..."
                className="pl-9"
              />
            </div>
            <select
              value={userRoleFilter}
              onChange={(e) => setUserRoleFilter(e.target.value)}
              className="h-10 rounded-lg border border-border-strong bg-surface px-3 text-sm text-foreground"
            >
              <option value="">All roles</option>
              <option value="USER">Customer</option>
              <option value="RESTAURANT">Restaurant Partner</option>
              <option value="ADMIN">Admin</option>
            </select>
            <Button variant="outline" size="sm" onClick={() => void loadUsers()}>
              Filter
            </Button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-border bg-surface">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="border-b border-border bg-surface-muted/60 text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Linked Kitchen / Diet</th>
                  <th className="px-4 py-3">Orders</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3">
                      <div className="font-medium text-foreground">{u.fullName}</div>
                      <div className="text-xs text-muted-foreground">{u.email}</div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        tone={
                          u.role === "ADMIN"
                            ? "accent"
                            : u.role === "RESTAURANT"
                              ? "primary"
                              : "neutral"
                        }
                      >
                        {u.role}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {u.managedRestaurant ? (
                        <span className="font-medium text-foreground">
                          {u.managedRestaurant.id} · {u.managedRestaurant.name}
                        </span>
                      ) : (
                        <span>
                          {u.diet ?? "—"} {u.preferredCity ? `· ${u.preferredCity}` : ""}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">{u.orderCount}</td>
                    <td className="px-4 py-3">
                      <Badge tone={u.isActive ? "success" : "error"}>
                        {u.isActive ? "Active" : "Disabled"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {u.role === "ADMIN" ? (
                        <span className="text-xs text-muted-foreground">Protected</span>
                      ) : (
                        <Button
                          variant={u.isActive ? "outline" : "primary"}
                          size="sm"
                          onClick={() => void handleToggleUserActive(u)}
                        >
                          {u.isActive ? "Deactivate" : "Activate"}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {/* RESTAURANTS TAB */}
      {tab === "restaurants" ? (
        <div className="mt-6 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden={true} />
              <Input
                value={restSearch}
                onChange={(e) => setRestSearch(e.target.value)}
                placeholder="Search ID, name, or cuisine..."
                className="pl-9"
              />
            </div>
            <select
              value={restCityFilter}
              onChange={(e) => setRestCityFilter(e.target.value)}
              className="h-10 rounded-lg border border-border-strong bg-surface px-3 text-sm text-foreground"
            >
              <option value="">All cities</option>
              {CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <Button variant="primary" size="sm" onClick={() => setCreateRestOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden={true} />
              Add Restaurant
            </Button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-border bg-surface">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead className="border-b border-border bg-surface-muted/60 text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Kitchen</th>
                  <th className="px-4 py-3">City / Cuisine</th>
                  <th className="px-4 py-3">Menu / Orders</th>
                  <th className="px-4 py-3">Partner Login</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {restaurants.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3">
                      <div className="font-medium text-foreground">
                        <span className="mr-2 font-mono text-xs text-muted-foreground">{r.id}</span>
                        {r.name}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        ★ {r.rating} · {r.openHours?.raw ?? "—"}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-medium text-foreground">{r.city}</div>
                      <div className="text-muted-foreground">{r.cuisine}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {r.dishCount} dishes · {r.orderCount} orders
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {r.owners.length > 0 ? (
                        r.owners.map((o) => (
                          <div key={o.id} className="font-medium text-primary">
                            {o.email}
                          </div>
                        ))
                      ) : (
                        <span className="text-muted-foreground">Unassigned</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => void handleToggleRestaurantOpen(r)}
                        className="cursor-pointer"
                      >
                        <Badge tone={r.isOpen ? "success" : "error"}>
                          {r.isOpen ? "OPEN" : "CLOSED"}
                        </Badge>
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setOwnerTarget(r);
                            setOwnerForm({
                              fullName: r.owners[0]?.fullName ?? `${r.name} Manager`,
                              email: r.owners[0]?.email ?? "",
                              password: "",
                              phoneNumber: "",
                            });
                          }}
                        >
                          <KeyRound className="h-3.5 w-3.5" aria-hidden={true} />
                          Partner Login
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Delete ${r.name}`}
                          onClick={() => void handleDeleteRestaurant(r)}
                          className="text-error hover:bg-error-soft"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden={true} />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {/* DISHES TAB */}
      {tab === "dishes" ? (
        <div className="mt-6 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden={true} />
              <Input
                value={dishSearch}
                onChange={(e) => setDishSearch(e.target.value)}
                placeholder="Search dish name or ID..."
                className="pl-9"
              />
            </div>
            <select
              value={dishVegFilter}
              onChange={(e) => setDishVegFilter(e.target.value)}
              className="h-10 rounded-lg border border-border-strong bg-surface px-3 text-sm text-foreground"
            >
              <option value="">All types</option>
              <option value="veg">Veg</option>
              <option value="egg">Egg</option>
              <option value="nonveg">Non-veg</option>
            </select>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setEditDish(null);
                setDishForm({
                  id: `D${Math.floor(4000 + Math.random() * 5999)}`,
                  restaurantId: "R001",
                  name: "",
                  vegType: "veg",
                  jainFriendly: false,
                  spiceLevel: 2,
                  allergens: "",
                  price: "249",
                  prepMinutes: 20,
                });
                setCreateDishOpen(true);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden={true} />
              Add Dish
            </Button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-border bg-surface">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="border-b border-border bg-surface-muted/60 text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Dish</th>
                  <th className="px-4 py-3">Restaurant</th>
                  <th className="px-4 py-3">Dietary</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Allergens</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {dishes.map((d) => (
                  <tr key={d.id}>
                    <td className="px-4 py-3">
                      <div className="font-medium text-foreground">
                        <span className="mr-2 font-mono text-xs text-muted-foreground">{d.id}</span>
                        {d.name}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Spice {d.spiceLevel}/5 · {d.prepMinutes} mins · ★ {d.rating}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-medium text-foreground">{d.restaurant.name}</div>
                      <div className="text-muted-foreground">{d.restaurant.city}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        <Badge tone={d.vegType === "veg" ? "success" : d.vegType === "egg" ? "warning" : "error"}>
                          {d.vegType.toUpperCase()}
                        </Badge>
                        {d.jainFriendly ? <Badge tone="primary">Jain</Badge> : null}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-semibold">{formatInr(d.price)}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {d.allergens.length > 0 ? d.allergens.join(", ") : "None"}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setEditDish(d);
                            setDishForm({
                              id: d.id,
                              restaurantId: d.restaurantId,
                              name: d.name,
                              vegType: d.vegType,
                              jainFriendly: d.jainFriendly,
                              spiceLevel: d.spiceLevel,
                              allergens: d.allergens.join(", "),
                              price: d.price,
                              prepMinutes: d.prepMinutes,
                            });
                            setCreateDishOpen(true);
                          }}
                        >
                          <Edit3 className="h-4 w-4" aria-hidden={true} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-error hover:bg-error-soft"
                          onClick={() => void handleDeleteDish(d)}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden={true} />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {/* ORDERS TAB */}
      {tab === "orders" ? (
        <div className="mt-6 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden={true} />
              <Input
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder="Search order #, customer email, or restaurant..."
                className="pl-9"
              />
            </div>
            <select
              value={orderStatusFilter}
              onChange={(e) => setOrderStatusFilter(e.target.value)}
              className="h-10 rounded-lg border border-border-strong bg-surface px-3 text-sm text-foreground"
            >
              <option value="">All statuses</option>
              <option value="PLACED">Placed</option>
              <option value="ACCEPTED">Accepted</option>
              <option value="PREPARING">Preparing</option>
              <option value="OUT_FOR_DELIVERY">Out for Delivery</option>
              <option value="DELIVERED">Delivered</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>

          <div className="space-y-3">
            {orders.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border-strong bg-surface p-10 text-center text-sm text-muted-foreground">
                No matching orders found.
              </div>
            ) : (
              orders.map((o) => {
                const next = NEXT_STATUS[o.status];
                const terminal = o.status === "DELIVERED" || o.status === "CANCELLED";
                return (
                  <div
                    key={o.id}
                    className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-semibold text-foreground">
                          {o.orderNumber}
                        </span>
                        <Badge tone={STATUS_TONE[o.status]}>
                          {o.status.replaceAll("_", " ")}
                        </Badge>
                        <span className="text-sm font-semibold text-foreground">
                          {formatInr(o.total)}
                        </span>
                      </div>
                      <p className="text-sm text-foreground">
                        {o.restaurant.name} ({o.restaurant.city}) ·{" "}
                        <span className="text-muted-foreground">
                          {o.customer.fullName} ({o.customer.email})
                        </span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {o.items.map((i) => `${i.quantity}× ${i.dishName}`).join(", ")}
                      </p>
                    </div>
                    {!terminal ? (
                      <div className="flex shrink-0 flex-wrap gap-2">
                        {next ? (
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => void handleOrderStatus(o.id, next.status)}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden={true} />
                            {next.label}
                          </Button>
                        ) : null}
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-error"
                          onClick={() => void handleOrderStatus(o.id, "CANCELLED")}
                        >
                          <XCircle className="h-3.5 w-3.5" aria-hidden={true} />
                          Cancel
                        </Button>
                      </div>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : null}

      {/* INSIGHTS & EVAL TAB */}
      {tab === "insights" && insights ? (
        <div className="mt-6 space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-border bg-surface p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold text-foreground">
                  Taste DNA Adventure Modes
                </h2>
                <Badge tone="primary">
                  <Activity className="h-3 w-3" aria-hidden={true} />
                  {insights.totalFeedback} total signals
                </Badge>
              </div>
              <div className="mt-4 space-y-3">
                {insights.adventureModes.map((m) => (
                  <div key={m.mode} className="flex items-center justify-between rounded-lg bg-surface-muted px-4 py-3 text-sm">
                    <span className="font-medium text-foreground">{m.mode}</span>
                    <span className="font-semibold text-primary">{m.count} users</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-border bg-surface p-5">
              <h2 className="font-display text-lg font-semibold text-foreground">
                Top Preferred Cuisines
              </h2>
              <div className="mt-4 space-y-2">
                {insights.topCuisines.map((c) => (
                  <div key={c.cuisine} className="flex items-center justify-between rounded-lg border border-border px-4 py-2.5 text-sm">
                    <span className="font-medium text-foreground">{c.cuisine}</span>
                    <span className="text-xs text-muted-foreground">
                      {c.users} users · avg score {c.avgScore}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-surface p-5">
            <h2 className="font-display text-lg font-semibold text-foreground">
              Evaluation Intents ({insights.evaluationIntents.length})
            </h2>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {insights.evaluationIntents.map((intent) => (
                <div key={intent.id} className="rounded-lg border border-border bg-surface-muted/40 p-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-primary">{intent.id}</span>
                    <span className="text-[11px] text-muted-foreground">
                      {String(intent.profile?.diet ?? "")}{" "}
                      {intent.profile?.city ? `· ${String(intent.profile.city)}` : ""}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-foreground">
                    {intent.requestText}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {/* Create Restaurant Dialog */}
      <Dialog
        open={createRestOpen}
        onClose={() => setCreateRestOpen(false)}
        title="Add New Restaurant"
        description="Register a new kitchen directly in the Twiggy Genie database."
      >
        <form onSubmit={handleCreateRestaurant} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="r-id">ID (e.g. R121)</FieldLabel>
              <Input
                id="r-id"
                value={restForm.id}
                onChange={(e) => setRestForm({ ...restForm, id: e.target.value })}
                required
              />
            </div>
            <div>
              <FieldLabel htmlFor="r-city">City</FieldLabel>
              <select
                id="r-city"
                value={restForm.city}
                onChange={(e) => setRestForm({ ...restForm, city: e.target.value })}
                className="mt-1 h-10 w-full rounded-lg border border-border-strong bg-surface px-3 text-sm"
              >
                {CITIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="r-name">Name</FieldLabel>
            <Input
              id="r-name"
              value={restForm.name}
              onChange={(e) => setRestForm({ ...restForm, name: e.target.value })}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="r-cuisine">Cuisine</FieldLabel>
              <Input
                id="r-cuisine"
                value={restForm.cuisine}
                onChange={(e) => setRestForm({ ...restForm, cuisine: e.target.value })}
                required
              />
            </div>
            <div>
              <FieldLabel htmlFor="r-hours">Hours</FieldLabel>
              <Input
                id="r-hours"
                value={restForm.openHoursRaw}
                onChange={(e) => setRestForm({ ...restForm, openHoursRaw: e.target.value })}
                required
              />
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="r-desc">Description</FieldLabel>
            <Input
              id="r-desc"
              value={restForm.description}
              onChange={(e) => setRestForm({ ...restForm, description: e.target.value })}
              required
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setCreateRestOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">Create Restaurant</Button>
          </div>
        </form>
      </Dialog>

      {/* Assign Restaurant Partner Dialog */}
      <Dialog
        open={ownerTarget !== null}
        onClose={() => setOwnerTarget(null)}
        title={`Partner Login — ${ownerTarget?.name ?? ""}`}
        description="Creates or resets a dedicated RESTAURANT account scoped strictly to this kitchen."
      >
        <form onSubmit={handleAssignOwner} className="space-y-4">
          <div>
            <FieldLabel htmlFor="o-name">Manager Name</FieldLabel>
            <Input
              id="o-name"
              value={ownerForm.fullName}
              onChange={(e) => setOwnerForm({ ...ownerForm, fullName: e.target.value })}
              required
            />
          </div>
          <div>
            <FieldLabel htmlFor="o-email">Partner Login Email</FieldLabel>
            <Input
              id="o-email"
              type="email"
              value={ownerForm.email}
              onChange={(e) => setOwnerForm({ ...ownerForm, email: e.target.value })}
              placeholder="owner@kitchen.com"
              required
            />
          </div>
          <div>
            <FieldLabel htmlFor="o-pass">Password (min 6 characters)</FieldLabel>
            <Input
              id="o-pass"
              type="password"
              minLength={6}
              value={ownerForm.password}
              onChange={(e) => setOwnerForm({ ...ownerForm, password: e.target.value })}
              required
            />
          </div>
          <div>
            <FieldLabel htmlFor="o-phone">Phone (optional)</FieldLabel>
            <Input
              id="o-phone"
              value={ownerForm.phoneNumber}
              onChange={(e) => setOwnerForm({ ...ownerForm, phoneNumber: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOwnerTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">Save Partner Login</Button>
          </div>
        </form>
      </Dialog>

      {/* Add / Edit Dish Dialog */}
      <Dialog
        open={createDishOpen}
        onClose={() => setCreateDishOpen(false)}
        title={editDish ? `Edit Dish (${editDish.id})` : "Add Menu Dish"}
      >
        <form onSubmit={handleSaveDish} className="space-y-4">
          {!editDish ? (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <FieldLabel htmlFor="d-id">Dish ID</FieldLabel>
                <Input
                  id="d-id"
                  value={dishForm.id}
                  onChange={(e) => setDishForm({ ...dishForm, id: e.target.value })}
                  required
                />
              </div>
              <div>
                <FieldLabel htmlFor="d-rest">Restaurant ID</FieldLabel>
                <Input
                  id="d-rest"
                  value={dishForm.restaurantId}
                  onChange={(e) => setDishForm({ ...dishForm, restaurantId: e.target.value })}
                  required
                />
              </div>
            </div>
          ) : null}
          <div>
            <FieldLabel htmlFor="d-name">Dish Name</FieldLabel>
            <Input
              id="d-name"
              value={dishForm.name}
              onChange={(e) => setDishForm({ ...dishForm, name: e.target.value })}
              required
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <FieldLabel htmlFor="d-veg">Diet Type</FieldLabel>
              <select
                id="d-veg"
                value={dishForm.vegType}
                onChange={(e) => setDishForm({ ...dishForm, vegType: e.target.value as VegType })}
                className="mt-1 h-10 w-full rounded-lg border border-border-strong bg-surface px-2 text-sm"
              >
                <option value="veg">Veg</option>
                <option value="egg">Egg</option>
                <option value="nonveg">Non-veg</option>
              </select>
            </div>
            <div>
              <FieldLabel htmlFor="d-price">Price (INR)</FieldLabel>
              <Input
                id="d-price"
                type="number"
                step="0.01"
                value={dishForm.price}
                onChange={(e) => setDishForm({ ...dishForm, price: e.target.value })}
                required
              />
            </div>
            <div>
              <FieldLabel htmlFor="d-prep">Prep Mins</FieldLabel>
              <Input
                id="d-prep"
                type="number"
                value={dishForm.prepMinutes}
                onChange={(e) => setDishForm({ ...dishForm, prepMinutes: Number(e.target.value) })}
                required
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="d-spice">Spice (0–5)</FieldLabel>
              <Input
                id="d-spice"
                type="number"
                min={0}
                max={5}
                value={dishForm.spiceLevel}
                onChange={(e) => setDishForm({ ...dishForm, spiceLevel: Number(e.target.value) })}
              />
            </div>
            <label className="mt-6 flex items-center gap-2 text-sm font-medium text-foreground">
              <input
                type="checkbox"
                checked={dishForm.jainFriendly}
                onChange={(e) => setDishForm({ ...dishForm, jainFriendly: e.target.checked })}
              />
              Jain-friendly
            </label>
          </div>
          <div>
            <FieldLabel htmlFor="d-allergens">Allergens (comma-separated)</FieldLabel>
            <Input
              id="d-allergens"
              value={dishForm.allergens}
              onChange={(e) => setDishForm({ ...dishForm, allergens: e.target.value })}
              placeholder="dairy, gluten, nuts"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setCreateDishOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              {editDish ? "Save Changes" : "Create Dish"}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
