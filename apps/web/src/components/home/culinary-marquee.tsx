import React from "react";
import { Sparkles } from "lucide-react";

const ITEMS = [
  "Bengaluru",
  "South Indian",
  "Mumbai",
  "Jain-Friendly",
  "Delhi",
  "Slow-Cooked Biryani",
  "Hyderabad",
  "Allergen-Aware",
  "Chennai",
  "Coastal Seafood",
  "Pune",
  "Live Gemini + MCP",
];

export function CulinaryMarquee() {
  const repeated = [...ITEMS, ...ITEMS];
  return (
    <div
      className="tg-marquee overflow-hidden border-b border-border bg-primary py-3 text-primary-foreground"
      aria-hidden="true"
    >
      <div className="tg-marquee-track items-center gap-8">
        {repeated.map((label, idx) => (
          <span
            key={`${label}-${idx}`}
            className="inline-flex shrink-0 items-center gap-8 text-xs font-semibold uppercase tracking-[0.18em] text-primary-foreground/90"
          >
            <span>{label}</span>
            <Sparkles className="h-3 w-3 text-[#f7c59f]" />
          </span>
        ))}
      </div>
    </div>
  );
}
