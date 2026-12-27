"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  ClipboardList,
  Edit3,
  Plus,
  RefreshCw,
  ShieldAlert,
  Store,
  Trash2,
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

interface PartnerDashboardData {
  restaurant: {
    id: string;
    name: string;
    city: string;
    cuisine: string;
    description: string;
    rating: string;
    isOpen: boolean;
    priceBand: number;
    openHours: { raw?: string; open?: string; close?: string } | null;
  };
  stats: {
    dishCount: number;
    totalOrders: number;
    activeOrders: number;
    revenue: string;
  };
  orders: PartnerOrderRow[];
}

interface PartnerOrderRow {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  total: string;
  placedAt: string;
  customerName: string;
  specialInstructions: string | null;
  items: Array<{ dishName: string; quantity: number; subtotal: string }>;
}

interface PartnerDishRow {
  id: string;
  name: string;
  vegType: VegType;
  jainFriendly: boolean;
  spiceLevel: number;
  allergens: string[];
  price: string;
  prepMinutes: number;
  rating: string;
}

const STATUS_TONE: Record<OrderStatus, "neutral" | "primary" | "accent" | "success" | "warning" | "error" | "info"> = {
  PLACED: "info",
  ACCEPTED: "primary",
  PREPARING: "warning",
  OUT_FOR_DELIVERY: "accent",
  DELIVERED: "success",
  CANCELLED: "error",
};

const NEXT_STATUS: Partial<Record<OrderStatus, { status: OrderStatus; label: string }>> = {
  PLACED: { status: "ACCEPTED", label: "Accept Order" },
  ACCEPTED: { status: "PREPARING", label: "Start Preparing" },
  PREPARING: { status: "OUT_FOR_DELIVERY", label: "Out for Delivery" },
  OUT_FOR_DELIVERY: { status: "DELIVERED", label: "Mark Delivered" },
};

export default function RestaurantPartnerPage() {
  const { user, isLoading: authLoading } = useAuth();
  const { notify } = useToast();

  const [tab, setTab] = useState<"orders" | "menu">("orders");
  const [loading, setLoading] = useState(false);
  const [dashboard, setDashboard] = useState<PartnerDashboardData | null>(null);
  const [dishes, setDishes] = useState<PartnerDishRow[]>([]);

  const [editKitchenOpen, setEditKitchenOpen] = useState(false);
  const [kitchenForm, setKitchenForm] = useState({
    description: "",
    openHoursRaw: "09:00-22:30",
    priceBand: 2,
  });

  const [dishDialogOpen, setDishDialogOpen] = useState(false);
  const [editingDish, setEditingDish] = useState<PartnerDishRow | null>(null);
  const [dishForm, setDishForm] = useState({
    name: "",
    vegType: "veg" as VegType,
    jainFriendly: false,
    spiceLevel: 2,
    allergens: "",
    price: "249",
    prepMinutes: 20,
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [dash, menu] = await Promise.all([
        api.partner.dashboard(),
        api.partner.dishes(),
      ]);
      const d = dash as unknown as PartnerDashboardData;
      setDashboard(d);
      setKitchenForm({
        description: d.restaurant.description,
        openHoursRaw: d.restaurant.openHours?.raw ?? "09:00-22:30",
        priceBand: d.restaurant.priceBand,
      });
      setDishes(menu as unknown as PartnerDishRow[]);
    } catch (err) {
      notify({
        tone: "error",
        title: "Failed to load partner hub",
        description: err instanceof ApiError ? err.message : undefined,
      });
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    if (authLoading || user?.role !== "RESTAURANT") return;
    void loadAll();
  }, [authLoading, user, loadAll]);

  if (authLoading) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-4xl items-center justify-center px-4">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!user || user.role !== "RESTAURANT") {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <div className="rounded-2xl border border-border-strong bg-surface p-8 shadow-[var(--tg-shadow-sm)]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-warning-soft text-warning">
            <ShieldAlert className="h-6 w-6" aria-hidden={true} />
          </div>
          <h1 className="mt-4 font-display text-2xl font-semibold text-foreground">
            Restaurant partner access required
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Sign in with a partner account assigned by the Twiggy Genie administrator to manage your kitchen.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/login?role=RESTAURANT" className={buttonVariants({ variant: "primary" })}>
              Partner Sign In
            </Link>
            <Link href="/" className={buttonVariants({ variant: "outline" })}>
              Return Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  async function handleToggleOpen() {
    if (!dashboard) return;
    try {
      await api.partner.updateRestaurant({ isOpen: !dashboard.restaurant.isOpen });
      notify({
        tone: "success",
        title: `Kitchen is now ${!dashboard.restaurant.isOpen ? "OPEN" : "CLOSED"}`,
      });
      await loadAll();
    } catch (err) {
      notify({
        tone: "error",
        title: "Failed to update status",
        description: err instanceof ApiError ? err.message : undefined,
      });
    }
  }

  async function handleSaveKitchen(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.partner.updateRestaurant({
        description: kitchenForm.description.trim(),
        openHoursRaw: kitchenForm.openHoursRaw.trim(),
        priceBand: Number(kitchenForm.priceBand),
      });
      notify({ tone: "success", title: "Kitchen profile updated" });
      setEditKitchenOpen(false);
      await loadAll();
    } catch (err) {
      notify({
        tone: "error",
        title: "Could not save kitchen profile",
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
    const payload = {
      name: dishForm.name.trim(),
      vegType: dishForm.vegType,
      jainFriendly: dishForm.jainFriendly,
      spiceLevel: Number(dishForm.spiceLevel),
      allergens,
      price: Number(dishForm.price),
      prepMinutes: Number(dishForm.prepMinutes),
    };
    try {
      if (editingDish) {
        await api.partner.updateDish(editingDish.id, payload);
        notify({ tone: "success", title: `Updated ${payload.name}` });
      } else {
        await api.partner.createDish(payload);
        notify({ tone: "success", title: `Added ${payload.name} to menu` });
      }
      setDishDialogOpen(false);
      await loadAll();
    } catch (err) {
      notify({
        tone: "error",
        title: "Could not save dish",
        description: err instanceof ApiError ? err.message : undefined,
      });
    }
  }

  async function handleDeleteDish(dish: PartnerDishRow) {
    if (!window.confirm(`Remove "${dish.name}" from your menu?`)) return;
    try {
      await api.partner.deleteDish(dish.id);
      notify({ tone: "success", title: `Removed ${dish.name}` });
      await loadAll();
    } catch (err) {
      notify({
        tone: "error",
        title: "Could not delete dish",
        description: err instanceof ApiError ? err.message : undefined,
      });
    }
  }

  async function handleAdvanceOrder(orderId: string, status: OrderStatus) {
    try {
      await api.partner.updateOrderStatus(orderId, status);
      notify({ tone: "success", title: `Order updated to ${status.replaceAll("_", " ")}` });
      await loadAll();
    } catch (err) {
      notify({
        tone: "error",
        title: "Order update failed",
        description: err instanceof ApiError ? err.message : undefined,
      });
    }
  }

  return (
    <div className="mx-auto max-w-[var(--tg-container-max)] px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      {dashboard ? (
        <div className="flex flex-col gap-4 border-b border-border pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="primary">
                <Store className="h-3 w-3" aria-hidden={true} />
                Partner Hub · {dashboard.restaurant.id}
              </Badge>
              <Badge tone={dashboard.restaurant.isOpen ? "success" : "error"}>
                {dashboard.restaurant.isOpen ? "ACCEPTING ORDERS" : "CLOSED"}
              </Badge>
            </div>
            <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              {dashboard.restaurant.name}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {dashboard.restaurant.city} · {dashboard.restaurant.cuisine} · ★{" "}
              {dashboard.restaurant.rating} · Hours:{" "}
              {dashboard.restaurant.openHours?.raw ?? "—"}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant={dashboard.restaurant.isOpen ? "outline" : "primary"}
              size="sm"
              onClick={() => void handleToggleOpen()}
            >
              {dashboard.restaurant.isOpen ? "Close Kitchen" : "Open Kitchen"}
            </Button>
            <Button variant="outline" size="sm" onClick={() => setEditKitchenOpen(true)}>
              <Edit3 className="h-4 w-4" aria-hidden={true} />
              Edit Hours
            </Button>
            <Button variant="ghost" size="sm" onClick={() => void loadAll()}>
              <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} aria-hidden={true} />
            </Button>
          </div>
        </div>
      ) : (
        <div className="py-12 text-center text-sm text-muted-foreground">
          {loading ? "Loading your kitchen dashboard..." : "No kitchen data found."}
        </div>
      )}

      {dashboard ? (
        <>
          {/* KPIs */}
          <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              { label: "Total Revenue", value: formatInr(dashboard.stats.revenue) },
              { label: "Active Orders", value: dashboard.stats.activeOrders },
              { label: "Total Orders", value: dashboard.stats.totalOrders },
              { label: "Menu Dishes", value: dashboard.stats.dishCount },
            ].map((kpi) => (
              <div key={kpi.label} className="rounded-xl border border-border bg-surface p-5">
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  {kpi.label}
                </p>
                <p className="mt-2 font-display text-2xl font-semibold text-foreground sm:text-3xl">
                  {kpi.value}
                </p>
              </div>
            ))}
          </div>

          {/* Tabs */}
          <div className="mt-6 flex gap-1 rounded-xl border border-border bg-surface-muted p-1 sm:w-fit">
            {[
              { id: "orders" as const, label: "Incoming Orders", icon: ClipboardList },
              { id: "menu" as const, label: "Menu Manager", icon: UtensilsCrossed },
            ].map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={cn(
                    "relative flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors",
                    active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {active ? (
                    <motion.span
                      layoutId="partner-active-tab"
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

          {/* Incoming Orders */}
          {tab === "orders" ? (
            <div className="mt-6 space-y-3">
              {dashboard.orders.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border-strong bg-surface p-12 text-center text-sm text-muted-foreground">
                  No incoming orders yet. Keep your kitchen open to receive orders!
                </div>
              ) : (
                dashboard.orders.map((o) => {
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
                          Customer: <span className="font-medium">{o.customerName}</span>
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {o.items.map((i) => `${i.quantity}× ${i.dishName}`).join(", ")}
                        </p>
                        {o.specialInstructions ? (
                          <p className="text-xs text-accent">Note: {o.specialInstructions}</p>
                        ) : null}
                      </div>
                      {!terminal ? (
                        <div className="flex shrink-0 flex-wrap gap-2">
                          {next ? (
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => void handleAdvanceOrder(o.id, next.status)}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden={true} />
                              {next.label}
                            </Button>
                          ) : null}
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-error"
                            onClick={() => void handleAdvanceOrder(o.id, "CANCELLED")}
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
          ) : null}

          {/* Menu Manager */}
          {tab === "menu" ? (
            <div className="mt-6 space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  Showing {dishes.length} dish{dishes.length === 1 ? "" : "es"} on your menu.
                </p>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setEditingDish(null);
                    setDishForm({
                      name: "",
                      vegType: "veg",
                      jainFriendly: false,
                      spiceLevel: 2,
                      allergens: "",
                      price: "249",
                      prepMinutes: 20,
                    });
                    setDishDialogOpen(true);
                  }}
                >
                  <Plus className="h-4 w-4" aria-hidden={true} />
                  Add Dish
                </Button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {dishes.map((d) => (
                  <div
                    key={d.id}
                    className="flex flex-col justify-between rounded-xl border border-border bg-surface p-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="font-mono text-[11px] text-muted-foreground">{d.id}</span>
                          <h3 className="font-semibold text-foreground">{d.name}</h3>
                        </div>
                        <span className="font-display text-base font-semibold text-foreground">
                          {formatInr(d.price)}
                        </span>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1">
                        <Badge tone={d.vegType === "veg" ? "success" : d.vegType === "egg" ? "warning" : "error"}>
                          {d.vegType.toUpperCase()}
                        </Badge>
                        {d.jainFriendly ? <Badge tone="primary">Jain</Badge> : null}
                        <Badge tone="neutral">Spice {d.spiceLevel}/5</Badge>
                      </div>
                      <p className="mt-2 text-xs text-muted-foreground">
                        {d.prepMinutes} mins · Allergens:{" "}
                        {d.allergens.length > 0 ? d.allergens.join(", ") : "None"}
                      </p>
                    </div>
                    <div className="mt-4 flex justify-end gap-2 border-t border-border pt-3">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setEditingDish(d);
                          setDishForm({
                            name: d.name,
                            vegType: d.vegType,
                            jainFriendly: d.jainFriendly,
                            spiceLevel: d.spiceLevel,
                            allergens: d.allergens.join(", "),
                            price: d.price,
                            prepMinutes: d.prepMinutes,
                          });
                          setDishDialogOpen(true);
                        }}
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden={true} />
                        Edit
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
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </>
      ) : null}

      {/* Edit Kitchen Dialog */}
      <Dialog
        open={editKitchenOpen}
        onClose={() => setEditKitchenOpen(false)}
        title="Edit Kitchen Details"
      >
        <form onSubmit={handleSaveKitchen} className="space-y-4">
          <div>
            <FieldLabel htmlFor="k-hours">Opening Hours (e.g. 09:00-22:30)</FieldLabel>
            <Input
              id="k-hours"
              value={kitchenForm.openHoursRaw}
              onChange={(e) => setKitchenForm({ ...kitchenForm, openHoursRaw: e.target.value })}
              required
            />
          </div>
          <div>
            <FieldLabel htmlFor="k-band">Price Band (1–4)</FieldLabel>
            <Input
              id="k-band"
              type="number"
              min={1}
              max={4}
              value={kitchenForm.priceBand}
              onChange={(e) => setKitchenForm({ ...kitchenForm, priceBand: Number(e.target.value) })}
              required
            />
          </div>
          <div>
            <FieldLabel htmlFor="k-desc">Description</FieldLabel>
            <Input
              id="k-desc"
              value={kitchenForm.description}
              onChange={(e) => setKitchenForm({ ...kitchenForm, description: e.target.value })}
              required
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setEditKitchenOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">Save Details</Button>
          </div>
        </form>
      </Dialog>

      {/* Add / Edit Dish Dialog */}
      <Dialog
        open={dishDialogOpen}
        onClose={() => setDishDialogOpen(false)}
        title={editingDish ? `Edit Dish (${editingDish.id})` : "Add Menu Dish"}
      >
        <form onSubmit={handleSaveDish} className="space-y-4">
          <div>
            <FieldLabel htmlFor="pd-name">Dish Name</FieldLabel>
            <Input
              id="pd-name"
              value={dishForm.name}
              onChange={(e) => setDishForm({ ...dishForm, name: e.target.value })}
              required
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <FieldLabel htmlFor="pd-veg">Type</FieldLabel>
              <select
                id="pd-veg"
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
              <FieldLabel htmlFor="pd-price">Price (INR)</FieldLabel>
              <Input
                id="pd-price"
                type="number"
                step="0.01"
                value={dishForm.price}
                onChange={(e) => setDishForm({ ...dishForm, price: e.target.value })}
                required
              />
            </div>
            <div>
              <FieldLabel htmlFor="pd-prep">Prep Mins</FieldLabel>
              <Input
                id="pd-prep"
                type="number"
                value={dishForm.prepMinutes}
                onChange={(e) => setDishForm({ ...dishForm, prepMinutes: Number(e.target.value) })}
                required
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="pd-spice">Spice (0–5)</FieldLabel>
              <Input
                id="pd-spice"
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
            <FieldLabel htmlFor="pd-allergens">Allergens (comma-separated)</FieldLabel>
            <Input
              id="pd-allergens"
              value={dishForm.allergens}
              onChange={(e) => setDishForm({ ...dishForm, allergens: e.target.value })}
              placeholder="dairy, gluten, nuts"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setDishDialogOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              {editingDish ? "Save Changes" : "Add Dish"}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
