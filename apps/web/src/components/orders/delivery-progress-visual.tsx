"use client";

import React from "react";
import { motion } from "framer-motion";
import {
  Bike,
  CheckCircle2,
  ChefHat,
  Home,
  ReceiptText,
  Store,
  XCircle,
} from "lucide-react";
import type { OrderStatus } from "@/types/api";
import { cn } from "@/lib/utils";

const STAGES: Array<{
  status: Exclude<OrderStatus, "CANCELLED">;
  label: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
}> = [
  { status: "PLACED", label: "Placed", icon: ReceiptText },
  { status: "ACCEPTED", label: "Accepted", icon: Store },
  { status: "PREPARING", label: "Preparing", icon: ChefHat },
  { status: "OUT_FOR_DELIVERY", label: "On the way", icon: Bike },
  { status: "DELIVERED", label: "Delivered", icon: Home },
];

export function DeliveryProgressVisual({
  status,
  isSimulated = true,
}: {
  status: OrderStatus;
  isSimulated?: boolean;
}) {
  if (status === "CANCELLED") {
    return (
      <div className="rounded-xl border border-error/30 bg-error-soft/55 p-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-error-soft text-error">
          <XCircle className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="mt-3 font-display text-xl font-medium text-foreground">
          Order cancelled
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          No further preparation or delivery steps will occur for this order.
        </p>
      </div>
    );
  }

  const activeIdx = Math.max(
    0,
    STAGES.findIndex((s) => s.status === status),
  );
  const progressPct = (activeIdx / (STAGES.length - 1)) * 100;

  return (
    <div className="rounded-xl border border-border-strong bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {status === "DELIVERED" ? (
            <CheckCircle2 className="h-5 w-5 text-success" aria-hidden="true" />
          ) : null}
          <h2 className="font-display text-xl font-medium text-foreground">
            {status === "PLACED" && "Waiting for restaurant confirmation"}
            {status === "ACCEPTED" && "Restaurant accepted your order"}
            {status === "PREPARING" && "Your dishes are being prepared"}
            {status === "OUT_FOR_DELIVERY" && "Order is out for delivery"}
            {status === "DELIVERED" && "Delivered — enjoy your meal"}
          </h2>
        </div>
        {isSimulated ? (
          <span className="rounded-sm border border-warning/30 bg-warning-soft px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-warning">
            Simulated progress
          </span>
        ) : null}
      </div>

      {/* Decorative Stage Path — NOT a real GPS map or courier tracker */}
      <div className="relative mt-7 px-2 sm:px-4">
        <div className="absolute top-5 right-6 left-6 h-1 rounded-full bg-secondary" aria-hidden="true">
          <motion.div
            initial={false}
            animate={{ width: `${progressPct}%` }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              "h-full rounded-full",
              status === "DELIVERED" ? "bg-success" : "bg-primary",
            )}
          />
        </div>

        <ol className="relative grid grid-cols-5 gap-1">
          {STAGES.map((stage, idx) => {
            const Icon = stage.icon;
            const completed = idx < activeIdx || status === "DELIVERED";
            const current = idx === activeIdx && status !== "DELIVERED";
            return (
              <li key={stage.status} className="flex flex-col items-center text-center">
                <div
                  className={cn(
                    "relative z-10 flex h-10 w-10 items-center justify-center rounded-full border-2 transition-colors",
                    completed && "border-primary bg-primary text-primary-foreground",
                    current && "border-accent bg-accent text-accent-foreground shadow-[var(--tg-shadow-sm)]",
                    !completed && !current && "border-border-strong bg-surface text-subtle-foreground",
                  )}
                >
                  {current ? (
                    <motion.span
                      aria-hidden="true"
                      initial={{ scale: 1, opacity: 0.45 }}
                      animate={{ scale: 1.55, opacity: 0 }}
                      transition={{
                        duration: 1.8,
                        repeat: Infinity,
                        ease: "easeOut",
                      }}
                      className="pointer-events-none absolute inset-0 rounded-full border-2 border-accent"
                    />
                  ) : null}
                  <Icon className="relative z-10 h-4 w-4" aria-hidden={true} />
                </div>
                <span
                  className={cn(
                    "mt-2 text-[10px] font-semibold sm:text-xs",
                    completed || current ? "text-foreground" : "text-subtle-foreground",
                  )}
                >
                  {stage.label}
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      {isSimulated ? (
        <p className="mt-5 border-t border-border pt-3 text-[11px] leading-relaxed text-subtle-foreground">
          Delivery progression is driven by Twiggy Genie&apos;s persistent database
          simulator — no live courier GPS coordinates or traffic data are used.
        </p>
      ) : null}
    </div>
  );
}
