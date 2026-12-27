"use client";

import React from "react";
import { motion } from "framer-motion";
import { TG_EASE } from "@/components/animation/motion-primitives";
import type { TasteRadarAxis } from "@/types/taste-dna";

const SIZE = 300;
const CENTER = SIZE / 2;
const RADIUS = 98;
const RINGS = [1, 2, 3, 4, 5];

function polarPoint(angle: number, radius: number): [number, number] {
  return [
    CENTER + Math.cos(angle) * radius,
    CENTER + Math.sin(angle) * radius,
  ];
}

export function TasteRadarChart({ axes }: { axes: TasteRadarAxis[] }) {
  const count = Math.max(axes.length, 3);
  const angleStep = (Math.PI * 2) / count;
  const startAngle = -Math.PI / 2;

  const polygonPoints = axes
    .map((item, idx) => {
      const ratio = Math.max(0.08, Math.min(1, item.value / item.max));
      const [x, y] = polarPoint(startAngle + idx * angleStep, RADIUS * ratio);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className="h-auto w-full max-w-[300px]"
        role="img"
        aria-label="Estimated Taste DNA radar chart showing spice, sweet, tangy, savoury, creamy, and adventure preference indicators"
      >
        {/* Concentric grid polygons */}
        {RINGS.map((ring) => {
          const r = (RADIUS * ring) / 5;
          const pts = axes
            .map((_, idx) => {
              const [x, y] = polarPoint(startAngle + idx * angleStep, r);
              return `${x.toFixed(1)},${y.toFixed(1)}`;
            })
            .join(" ");
          return (
            <polygon
              key={ring}
              points={pts}
              fill={ring === 5 ? "rgba(230, 238, 233, 0.38)" : "none"}
              stroke="var(--tg-border-strong)"
              strokeWidth={ring === 5 ? 1.2 : 0.7}
              strokeDasharray={ring < 5 ? "3 3" : undefined}
            />
          );
        })}

        {/* Axis spokes */}
        {axes.map((item, idx) => {
          const [x, y] = polarPoint(startAngle + idx * angleStep, RADIUS);
          return (
            <line
              key={item.axis}
              x1={CENTER}
              y1={CENTER}
              x2={x}
              y2={y}
              stroke="var(--tg-border-strong)"
              strokeWidth={0.8}
            />
          );
        })}

        {/* Animated Taste DNA polygon */}
        <motion.polygon
          initial={false}
          animate={{ points: polygonPoints }}
          transition={{ duration: 0.55, ease: TG_EASE }}
          fill="rgba(26, 58, 47, 0.24)"
          stroke="var(--tg-primary)"
          strokeWidth={2.4}
          strokeLinejoin="round"
        />

        {/* Vertex dots colored by explicit vs inferred vs unset */}
        {axes.map((item, idx) => {
          const ratio = Math.max(0.08, Math.min(1, item.value / item.max));
          const [cx, cy] = polarPoint(startAngle + idx * angleStep, RADIUS * ratio);
          const fill =
            item.source === "explicit"
              ? "var(--tg-accent)"
              : item.source === "inferred"
                ? "var(--tg-olive)"
                : "var(--tg-border-strong)";
          return (
            <motion.circle
              key={item.axis}
              initial={false}
              animate={{ cx, cy }}
              transition={{ duration: 0.55, ease: TG_EASE }}
              r={item.source === "unset" ? 3.5 : 5}
              fill={fill}
              stroke="var(--tg-surface)"
              strokeWidth={2}
            />
          );
        })}

        {/* Labels */}
        {axes.map((item, idx) => {
          const [lx, ly] = polarPoint(startAngle + idx * angleStep, RADIUS + 28);
          return (
            <g key={`label-${item.axis}`}>
              <text
                x={lx}
                y={ly - 4}
                textAnchor="middle"
                dominantBaseline="middle"
                className="fill-foreground text-[11px] font-semibold"
              >
                {item.axis}
              </text>
              <text
                x={lx}
                y={ly + 10}
                textAnchor="middle"
                dominantBaseline="middle"
                className="fill-muted-foreground text-[10px] font-medium"
              >
                {item.source === "unset" ? "—" : `${item.value}/${item.max}`}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Legend */}
      <div className="mt-2 flex flex-wrap items-center justify-center gap-4 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-accent" aria-hidden="true" />
          Stated by you
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-olive" aria-hidden="true" />
          Learned from activity
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-border-strong" aria-hidden="true" />
          Not set
        </span>
      </div>
      <p className="mt-2 max-w-xs text-center text-[10px] leading-relaxed text-subtle-foreground">
        Estimated preference indicators based on your answers &amp; feedback — not scientific measurements.
      </p>
    </div>
  );
}
