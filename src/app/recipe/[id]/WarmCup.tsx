"use client";

import { useEffect } from "react";
import { warmCup } from "@/components/cup/Cup";

/** Fetches guided mode's 3D cup while the sheet sits idle, so it is in when « Jouer » is tapped. */
export function WarmCup() {
  useEffect(warmCup, []);
  return null;
}
