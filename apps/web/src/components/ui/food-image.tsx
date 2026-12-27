"use client";

import React, { useState } from "react";
import Image, { type ImageProps } from "next/image";
import { UtensilsCrossed } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Editorial food image with reserved aspect ratio, smooth fade-in on load,
 * subtle hover zoom, and graceful fallback when an image fails to load.
 */
export function FoodImage({
  className,
  containerClassName,
  zoomOnHover = false,
  alt,
  ...props
}: ImageProps & {
  containerClassName?: string;
  zoomOnHover?: boolean;
}) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  return (
    <div
      className={cn(
        "relative overflow-hidden bg-surface-muted",
        containerClassName,
      )}
    >
      {!loaded && !failed ? (
        <div className="tg-skeleton absolute inset-0" aria-hidden="true" />
      ) : null}

      {failed ? (
        <div
          className="flex h-full w-full items-center justify-center bg-surface-muted text-subtle-foreground"
          role="img"
          aria-label={alt}
        >
          <UtensilsCrossed className="h-6 w-6 opacity-50" aria-hidden="true" />
        </div>
      ) : (
        <Image
          {...props}
          alt={alt}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={cn(
            "transition-all duration-500 ease-out",
            loaded ? "opacity-100 scale-100" : "opacity-0 scale-[1.015]",
            zoomOnHover && "group-hover:scale-[1.045]",
            className,
          )}
        />
      )}
    </div>
  );
}
