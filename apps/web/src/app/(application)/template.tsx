"use client";

import React from "react";
import { PageTransition } from "@/components/animation/motion-primitives";

export default function ApplicationTemplate({
  children,
}: {
  children: React.ReactNode;
}) {
  return <PageTransition>{children}</PageTransition>;
}
