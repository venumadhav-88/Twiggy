"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { Eye, EyeOff, ShieldCheck, Store, User } from "lucide-react";
import { TG_SPRING } from "@/components/animation/motion-primitives";
import { Button } from "@/components/ui/button";
import { FieldError, FieldLabel, Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/use-auth";
import { ApiError } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { loginFormSchema } from "@/lib/validators";
import { useToast } from "@/providers/toast-provider";
import type { UserRole } from "@/types/api";

const LOGIN_MODES: Array<{
  role: UserRole;
  label: string;
  eyebrow: string;
  heading: string;
  subtitle: string;
  placeholder: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
}> = [
  {
    role: "USER",
    label: "Customer",
    eyebrow: "Welcome back",
    heading: "Sign in to Twiggy Genie",
    subtitle: "Your Taste DNA, dietary guardrails, saved addresses, and active cart stay synced.",
    placeholder: "you@example.com",
    icon: User,
  },
  {
    role: "RESTAURANT",
    label: "Restaurant",
    eyebrow: "Partner Portal",
    heading: "Restaurant partner sign in",
    subtitle: "Manage your kitchen availability, live menu dishes, and incoming orders.",
    placeholder: "partner@restaurant.com",
    icon: Store,
  },
  {
    role: "ADMIN",
    label: "Admin",
    eyebrow: "Restricted Control Center",
    heading: "Platform admin sign in",
    subtitle: "Single-owner access for full Twiggy Genie platform management.",
    placeholder: "admin@twiggy.com",
    icon: ShieldCheck,
  },
];

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login, logout } = useAuth();
  const { notify } = useToast();

  const initialMode = (searchParams.get("role")?.toUpperCase() as UserRole) || "USER";
  const [mode, setMode] = useState<UserRole>(
    LOGIN_MODES.some((m) => m.role === initialMode) ? initialMode : "USER",
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const activeMeta = LOGIN_MODES.find((m) => m.role === mode) ?? LOGIN_MODES[0]!;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFieldErrors({});
    setFormError(null);

    const parsed = loginFormSchema.safeParse({ email, password });
    if (!parsed.success) {
      const nextErrors: { email?: string; password?: string } = {};
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === "email") nextErrors.email = issue.message;
        if (issue.path[0] === "password") nextErrors.password = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      const user = await login(parsed.data);

      // Verify account matches selected portal tab
      if (mode === "ADMIN" && user.role !== "ADMIN") {
        await logout();
        setFormError("This account does not have administrator privileges.");
        return;
      }
      if (mode === "RESTAURANT" && user.role !== "RESTAURANT") {
        await logout();
        setFormError(
          "This account is not registered as a restaurant partner. Use Customer login or ask Admin to link your restaurant.",
        );
        return;
      }

      notify({
        tone: "success",
        title: `Welcome back, ${user.fullName.split(" ")[0]}`,
      });

      if (user.role === "ADMIN") {
        router.push("/admin");
        return;
      }
      if (user.role === "RESTAURANT") {
        router.push("/restaurant");
        return;
      }

      const next = searchParams.get("next");
      const safeNext =
        next && next.startsWith("/") && !next.startsWith("//") ? next : "/discover";
      router.push(safeNext);
    } catch (err) {
      setFormError(
        err instanceof ApiError
          ? err.message
          : "Unable to sign in right now. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div>
      {/* Animated 3-role portal switcher */}
      <div
        className="mb-6 grid grid-cols-3 gap-1 rounded-xl border border-border-strong bg-surface-muted p-1"
        role="tablist"
        aria-label="Sign in portal"
      >
        {LOGIN_MODES.map((m) => {
          const Icon = m.icon;
          const active = m.role === mode;
          return (
            <button
              key={m.role}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setMode(m.role);
                setFormError(null);
              }}
              className={cn(
                "relative flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition",
                active
                  ? "text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {active ? (
                <motion.span
                  layoutId="tg-login-role-pill"
                  transition={TG_SPRING}
                  className="absolute inset-0 rounded-lg bg-primary shadow-[var(--tg-shadow-xs)]"
                  aria-hidden="true"
                />
              ) : null}
              <Icon className="relative z-10 h-3.5 w-3.5" aria-hidden={true} />
              <span className="relative z-10">{m.label}</span>
            </button>
          );
        })}
      </div>

      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
        {activeMeta.eyebrow}
      </p>
      <h2 className="mt-2 font-display text-3xl font-medium text-foreground">
        {activeMeta.heading}
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">{activeMeta.subtitle}</p>

      <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-5">
        {formError ? (
          <div
            role="alert"
            className="rounded-md border border-error/30 bg-error-soft px-4 py-3 text-sm text-error"
          >
            {formError}
          </div>
        ) : null}

        <div>
          <FieldLabel htmlFor="login-email" required>
            Email address
          </FieldLabel>
          <Input
            id="login-email"
            type="email"
            autoComplete="email"
            placeholder={activeMeta.placeholder}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            hasError={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? "login-email-error" : undefined}
          />
          <FieldError id="login-email-error" message={fieldErrors.email} />
        </div>

        <div>
          <FieldLabel htmlFor="login-password" required>
            Password
          </FieldLabel>
          <div className="relative">
            <Input
              id="login-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              hasError={Boolean(fieldErrors.password)}
              className="pr-11"
              aria-describedby={fieldErrors.password ? "login-password-error" : undefined}
            />
            <button
              type="button"
              onClick={() => setShowPassword((p) => !p)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute top-1/2 right-3 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <FieldError id="login-password-error" message={fieldErrors.password} />
        </div>

        <Button type="submit" size="lg" isLoading={isSubmitting} className="w-full">
          {mode === "ADMIN"
            ? "Enter Admin Portal"
            : mode === "RESTAURANT"
              ? "Open Partner Hub"
              : "Sign in"}
        </Button>
      </form>

      {mode === "USER" ? (
        <p className="mt-6 text-center text-sm text-muted-foreground">
          New to Twiggy Genie?{" "}
          <Link href="/register" className="font-semibold text-primary hover:underline">
            Create an account
          </Link>
        </p>
      ) : mode === "RESTAURANT" ? (
        <p className="mt-6 text-center text-xs text-muted-foreground">
          Need a partner login? Restaurant accounts are provisioned by the Twiggy Genie Admin.
        </p>
      ) : (
        <p className="mt-6 text-center text-xs text-muted-foreground">
          Restricted portal — only the single authorized platform administrator can sign in here.
        </p>
      )}
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="h-80 animate-pulse rounded-xl bg-surface-muted" />}>
      <LoginForm />
    </Suspense>
  );
}
