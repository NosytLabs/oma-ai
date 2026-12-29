"use client";

/** Shared motion tokens and variants used across the app. */

import { springs } from "./springs";
import type { Variants } from "@/lib/framer-motion-client";

/** CSS mirrors in globals.css (--ease-out / --ease-in-out) must stay in sync.
 *  Curves follow the 2026-12-29 UI-animation audit: bezier-easing (MIT)
 *  evaluated natively / by framer-motion — no extra dependency. */
export const EASE_OUT = [0.16, 1, 0.3, 1] as const;
export const EASE_IN_OUT = [0.65, 0, 0.35, 1] as const;
// Reuse the canonical spring token across animation entry points.
export const EASE_SPRING = springs.tab;

export const blurIn: Variants = {
	hidden: { opacity: 0, y: 16, filter: "blur(8px)" },
	show: {
		opacity: 1,
		y: 0,
		filter: "blur(0px)",
		transition: { duration: 0.7, ease: EASE_OUT },
	},
};
