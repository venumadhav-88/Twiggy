"use client";

import React, { use, useState } from "react";
import Link from "next/link";
import { ArrowLeft, RefreshCw, Wifi, WifiOff, XCircle } from "lucide-react";
import { ProtectedRoute } from "@/components/feedback/protected-route";
import { ErrorState, OrderTrackingSkeleton } from "@/components/feedback/states";
import { DeliveryProgressVisual } from "@/components/orders/delivery-progress-visual";
import { OrderStatusTimeline } from "@/components/orders/order-status-timeline";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FieldLabel, Textarea } from "@/components/ui/input";
import {
  useOrderTracking,
  type TrackingConnectionState,
} from "@/hooks/use-order-tracking";
import { api, ApiError } from "@/lib/api-client";
import { formatDateTime, formatInr, ORDER_STATUS_META } from "@/lib/formatters";
import { useToast } from "@/providers/toast-provider";

const CONN_META: Record<
  TrackingConnectionState,
  { label: string; tone: "success" | "warning" | "info" | "error" }
> = {
  connecting: { label: "Connecting…", tone: "info" },
  live: { label: "Live updates", tone: "success" },
  reconnecting: { label: "Reconnecting…", tone: "warning" },
  error: { label: "Offline", tone: "error" },
};

function OrderDetailContent({ orderId }: { orderId: string }) {
  const { notify } = useToast();
  const { tracking, connectionState, isLoading, error, refresh } =
    useOrderTracking(orderId);

  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [cancelling, setCancelling] = useState(false);

  async function handleCancel(e: React.FormEvent) {
    e.preventDefault();
    if (reason.trim().length < 3) {
      notify({
        tone: "error",
        title: "Cancellation reason required",
        description: "Provide at least 3 characters.",
      });
      return;
    }
    setCancelling(true);
    try {
      await api.orders.cancel(orderId, reason.trim());
      await refresh();
      setCancelOpen(false);
      setReason("");
      notify({ tone: "info", title: "Order cancelled" });
    } catch (err) {
      notify({
        tone: "error",
        title: "Cannot cancel order",
        description: err instanceof ApiError ? err.message : "Please try again.",
      });
    } finally {
      setCancelling(false);
    }
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <OrderTrackingSkeleton />
      </div>
    );
  }

  if (error || !tracking) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <ErrorState
          title="Order not found"
          message={error ?? "Unable to load this order."}
          onRetry={() => void refresh()}
        />
      </div>
    );
  }

  const metaStatus = ORDER_STATUS_META[tracking.status];
  const connMeta = CONN_META[connectionState];
  const isTerminal =
    tracking.status === "DELIVERED" || tracking.status === "CANCELLED";

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
      <Link
        href="/orders"
        className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground hover:text-primary"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Back to orders
      </Link>

      {/* Header */}
      <div className="mt-5 flex flex-wrap items-start justify-between gap-4 border-b border-border pb-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold text-foreground">
              {tracking.orderNumber}
            </span>
            <Badge tone={metaStatus.tone}>{metaStatus.label}</Badge>
            {!isTerminal ? (
              <Badge tone={connMeta.tone}>
                {connectionState === "live" ? (
                  <Wifi className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <WifiOff className="h-3 w-3" aria-hidden="true" />
                )}
                {connMeta.label}
              </Badge>
            ) : null}
          </div>
          <h1 className="mt-2 font-display text-3xl font-medium text-foreground">
            {tracking.restaurant?.name ?? "Your order"}
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            {tracking.placedAt ? `Placed ${formatDateTime(tracking.placedAt)}` : ""}
            {!isTerminal && tracking.estimatedDeliveryMinutes !== null
              ? ` · Estimated ${tracking.estimatedDeliveryMinutes} mins (simulated)`
              : !isTerminal
                ? " · ETA unavailable (delivery coordinates missing)"
                : ""}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => void refresh()}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
          {tracking.canCancel ? (
            <Button
              variant="danger"
              size="sm"
              onClick={() => setCancelOpen(true)}
            >
              <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
              Cancel order
            </Button>
          ) : null}
          {tracking.status === "DELIVERED" ? (
            <Link
              href="/discover"
              className={buttonVariants({ variant: "primary", size: "sm" })}
            >
              Order again
            </Link>
          ) : null}
        </div>
      </div>

      {/* Live Delivery Stage Visual */}
      <div className="mt-6">
        <DeliveryProgressVisual
          status={tracking.status}
          isSimulated={tracking.isSimulated ?? true}
        />
      </div>

      {/* Main grid */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          {tracking.timeline ? (
            <OrderStatusTimeline
              timeline={tracking.timeline}
              cancellation={tracking.cancellation}
            />
          ) : null}

          {tracking.items && tracking.items.length > 0 ? (
            <section className="rounded-xl border border-border bg-surface p-6">
              <h2 className="font-display text-xl font-medium text-foreground">
                Ordered items
              </h2>
              <ul className="mt-4 divide-y divide-border text-sm">
                {tracking.items.map((item) => (
                  <li key={item.id} className="flex justify-between py-3">
                    <div>
                      <p className="font-medium text-foreground">
                        {item.quantity} × {item.dishName}
                      </p>
                      <p className="text-xs text-muted-foreground tabular-price">
                        {formatInr(item.unitPrice)} snapshot
                      </p>
                    </div>
                    <span className="font-semibold tabular-price">
                      {formatInr(item.itemSubtotal)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        <aside className="space-y-6 lg:col-span-5">
          {tracking.pricing ? (
            <section className="rounded-xl border border-border bg-surface p-6">
              <h2 className="font-display text-xl font-medium text-foreground">
                Pricing snapshot
              </h2>
              <dl className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between text-muted-foreground">
                  <dt>Subtotal</dt>
                  <dd className="tabular-price">{formatInr(tracking.pricing.subtotal)}</dd>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <dt>Delivery fee</dt>
                  <dd className="tabular-price">
                    {formatInr(tracking.pricing.deliveryFee)}
                  </dd>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <dt>Platform fee</dt>
                  <dd className="tabular-price">
                    {formatInr(tracking.pricing.platformFee)}
                  </dd>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <dt>Tax</dt>
                  <dd className="tabular-price">{formatInr(tracking.pricing.tax)}</dd>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <dt>Discount</dt>
                  <dd className="tabular-price">
                    -{formatInr(tracking.pricing.discount)}
                  </dd>
                </div>
                <div className="flex justify-between border-t border-border pt-3 text-base font-bold text-foreground">
                  <dt>Total ({tracking.pricing.currency})</dt>
                  <dd className="text-primary tabular-price">
                    {formatInr(tracking.pricing.total)}
                  </dd>
                </div>
              </dl>
            </section>
          ) : null}

          {tracking.deliveryAddress ? (
            <section className="rounded-xl border border-border bg-surface p-6 text-sm">
              <h2 className="font-display text-xl font-medium text-foreground">
                Delivery address
              </h2>
              <p className="mt-3 font-semibold text-foreground">
                {tracking.deliveryAddress.recipientName}
              </p>
              <p className="text-xs text-muted-foreground">
                {tracking.deliveryAddress.phoneNumber}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                {tracking.deliveryAddress.addressLine1}
                {tracking.deliveryAddress.addressLine2
                  ? `, ${tracking.deliveryAddress.addressLine2}`
                  : ""}
                <br />
                {tracking.deliveryAddress.city}, {tracking.deliveryAddress.state}{" "}
                {tracking.deliveryAddress.postalCode}
              </p>
            </section>
          ) : null}
        </aside>
      </div>

      <Dialog
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title="Cancel this order?"
        description="Orders can only be cancelled while in PLACED status."
      >
        <form onSubmit={handleCancel} className="space-y-4">
          <div>
            <FieldLabel htmlFor="cancel-reason" required>
              Reason for cancellation
            </FieldLabel>
            <Textarea
              id="cancel-reason"
              required
              minLength={3}
              placeholder="e.g. Ordered by mistake"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCancelOpen(false)}
            >
              Keep order
            </Button>
            <Button type="submit" variant="danger" size="sm" isLoading={cancelling}>
              Confirm cancellation
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

export default function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return (
    <ProtectedRoute>
      <OrderDetailContent orderId={id} />
    </ProtectedRoute>
  );
}
