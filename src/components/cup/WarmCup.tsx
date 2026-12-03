"use client";

import { useEffect } from "react";
import { warmCup } from "./Cup";

/** On a list of recipes: fetches guided mode's 3D cup while the page sits idle, before a tap. */
export function WarmCup() {
  useEffect(warmCup, []);
  return null;
}
