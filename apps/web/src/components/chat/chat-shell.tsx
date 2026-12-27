"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Menu,
  PanelLeftOpen,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button-variants";
import { Skeleton } from "@/components/feedback/states";
import { useAuth } from "@/hooks/use-auth";
import { useGenieChat } from "@/hooks/use-genie-chat";
import { useLiveCart } from "@/hooks/use-live-cart";
import { formatInr } from "@/lib/formatters";
import { useToast } from "@/providers/toast-provider";
import type { ChatPhase } from "@/types/chat";
import { ChatMessageList } from "./chat-message-list";
import { ConversationSidebar } from "./conversation-sidebar";
import { MessageComposer } from "./message-composer";

const PHASE_BADGE: Record<
  ChatPhase,
  { label: string; tone: "neutral" | "info" | "warning" | "success" | "error" }
> = {
  IDLE: { label: "Live", tone: "success" },
  SUBMITTING: { label: "Sending", tone: "info" },
  STREAMING: { label: "Streaming", tone: "info" },
  TOOL_RUNNING: { label: "Running tool", tone: "warning" },
  AWAITING_USER_INPUT: { label: "Waiting", tone: "info" },
  AWAITING_ORDER_CONFIRMATION: { label: "Confirm order", tone: "warning" },
  AWAITING_HIGH_VALUE_APPROVAL: { label: "Approval required", tone: "warning" },
  COMPLETED: { label: "Live", tone: "success" },
  ERROR: { label: "Issue", tone: "error" },
};

export function ChatShell() {
  const { isAuthenticated, isLoading: authLoading, profile } = useAuth();
  const { cart } = useLiveCart();
  const { notify } = useToast();
  const chat = useGenieChat();

  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [initialPrompt, setInitialPrompt] = useState("");

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q");
    if (q) setInitialPrompt(q.slice(0, 4000));
  }, []);

  if (authLoading) {
    return (
      <div className="mx-auto max-w-[var(--tg-container-max)] px-4 py-8 sm:px-6 lg:px-8">
        <Skeleton className="h-[72vh] w-full rounded-xl" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-border-strong bg-primary-soft text-primary">
          <Sparkles className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="mt-5 font-display text-3xl font-medium text-foreground">
          Sign in to chat with Genie
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          Genie connects to the remote MCP server using your authenticated session so your
          dietary profile, allergen exclusions, cart, and order history remain isolated and
          private.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link
            href="/login?next=%2Fchat"
            className={buttonVariants({ variant: "primary", size: "md" })}
          >
            Sign in to continue
          </Link>
          <Link
            href="/register"
            className={buttonVariants({ variant: "outline", size: "md" })}
          >
            Create account
          </Link>
        </div>
      </div>
    );
  }

  const badge = PHASE_BADGE[chat.phase];

  return (
    <div className="mx-auto max-w-[var(--tg-container-max)] px-2 py-3 sm:px-6 sm:py-5 lg:px-8">
      <div className="flex h-[calc(100vh-10.5rem)] min-h-[540px] max-h-[820px] overflow-hidden rounded-xl border border-border-strong bg-surface shadow-[var(--tg-shadow-sm)] md:h-[calc(100vh-8.5rem)]">
        <ConversationSidebar
          conversations={chat.conversations}
          activeId={chat.activeConversationId}
          isLoading={chat.isLoadingList}
          error={chat.listError}
          isOpenDesktop={desktopSidebarOpen}
          isOpenMobile={mobileDrawerOpen}
          onCloseDesktop={() => setDesktopSidebarOpen(false)}
          onCloseMobile={() => setMobileDrawerOpen(false)}
          onNew={chat.startNewConversation}
          onSelect={(id) => void chat.selectConversation(id)}
          onDelete={(id) => {
            void chat
              .removeConversation(id)
              .then(() => notify({ tone: "info", title: "Conversation deleted" }))
              .catch(() =>
                notify({ tone: "error", title: "Could not delete conversation" }),
              );
          }}
        />

        <section className="flex min-w-0 flex-1 flex-col">
          {/* Header */}
          <header className="flex items-center justify-between gap-3 border-b border-border px-3.5 py-2.5 sm:px-5">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                aria-label="Open conversations drawer"
                className="inline-flex rounded-md border border-border p-1.5 text-muted-foreground hover:bg-surface-muted md:hidden"
              >
                <Menu className="h-4 w-4" aria-hidden="true" />
              </button>
              {!desktopSidebarOpen ? (
                <button
                  type="button"
                  onClick={() => setDesktopSidebarOpen(true)}
                  aria-label="Open conversation sidebar"
                  className="hidden rounded-md border border-border p-1.5 text-muted-foreground hover:bg-surface-muted md:inline-flex"
                >
                  <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : null}
              <div className="min-w-0">
                <h1 className="truncate font-display text-base font-medium text-foreground sm:text-lg">
                  {chat.activeTitle}
                </h1>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck className="h-3 w-3 text-primary" aria-hidden="true" />
                    {profile ? profile.diet : "Profile loading"}
                    {profile && profile.allergens.length > 0
                      ? ` · Excl. ${profile.allergens.join(", ")}`
                      : ""}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <Link
                href="/cart"
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1 text-xs font-semibold text-foreground transition hover:border-primary"
              >
                <ShoppingBag className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span className="tabular-price">{cart.itemCount}</span>
                {cart.itemCount > 0 ? (
                  <span className="hidden text-muted-foreground sm:inline tabular-price">
                    · {formatInr(cart.subtotal)}
                  </span>
                ) : null}
              </Link>
              <Badge tone={badge.tone}>{badge.label}</Badge>
            </div>
          </header>

          {chat.errorBanner ? (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 border-b border-error/25 bg-error-soft px-4 py-2 text-xs text-error"
            >
              <span className="inline-flex items-center gap-2">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {chat.errorBanner}
              </span>
              <button
                type="button"
                onClick={() => chat.setErrorBanner(null)}
                aria-label="Dismiss error banner"
                className="rounded p-0.5 hover:bg-error/10"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : null}

          {chat.isLoadingConversation ? (
            <div className="flex-1 space-y-4 p-6">
              <Skeleton className="ml-auto h-10 w-56 rounded-xl" />
              <Skeleton className="h-24 w-3/4 rounded-xl" />
            </div>
          ) : (
            <ChatMessageList
              messages={chat.messages}
              onSendPrompt={(prompt) => void chat.sendMessage(prompt)}
              onOrderPlaced={chat.attachOrderPlacedResult}
              onRequestFreshPreview={() => void chat.sendMessage("Prepare my order preview.")}
            />
          )}

          <MessageComposer
            isBusy={chat.isBusy}
            showPrompts={chat.messages.length > 0 && !chat.isBusy}
            initialPrompt={initialPrompt}
            onSend={(text) => void chat.sendMessage(text)}
            onStop={chat.stopStream}
          />
        </section>
      </div>
    </div>
  );
}
