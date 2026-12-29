"use client";

/**
	* StatsStrip — product facts as a terminal ledger.
	* Live model count hydrates after mount to avoid SSR mismatch.
	*/

import NumberFlow from "@number-flow/react";
import { Reveal } from "@/app/_components/home/reveal";
import { loadRawModelEntries, MIN_INPUT_PRICE_LABEL } from "@/lib/models-data";
import { useEffect, useState } from "react";
import { useLiveModelCount } from "./use-live-count";

const STATS: { label: string; value: string; hint: string; live?: boolean }[] =
	[
	{
		label: "Models enabled",
		value: "—",
		hint: "loading the current catalog",
		live: true,
	},
	{
		label: "From",
		value: MIN_INPUT_PRICE_LABEL,
		hint: "per 1M tokens (budget tier)",
	},
	{
		label: "Sign-in",
		value: "Wallet",
		hint: "or magic-link email",
	},
	{
		label: "Settlement",
		value: "USDC",
		hint: "Base · x402 optional",
	},
	] as const;

export function StatsStrip() {
	const liveCount = useLiveModelCount();
	// The count hook deliberately keeps the count null both while the
	// catalog loads AND when it cannot be read. Track settlement locally
	// (same deduped loader, no extra request) so the skeleton only shows
	// while the request is actually in flight; an unreadable catalog then
	// falls back to the plain unknown markers instead of pulsing forever.
	const [catalogSettled, setCatalogSettled] = useState(false);
	useEffect(() => {
		let alive = true;
		loadRawModelEntries().then(
			() => { if (alive) setCatalogSettled(true); },
			() => { if (alive) setCatalogSettled(true); },
		);
		return () => { alive = false; };
	}, []);
	const liveLoading = liveCount == null && !catalogSettled;
	// NumberFlow (MIT, barvian/number-flow) only transitions on value
	// change, so mount at 0 and roll to the live count on the next frame.
	// It respects prefers-reduced-motion by default; the accessible value
	// below always carries the final count, never the rolling digits.
	const [displayCount, setDisplayCount] = useState(0);
	useEffect(() => {
		if (liveCount == null) return;
		const id = requestAnimationFrame(() => setDisplayCount(liveCount));
		return () => cancelAnimationFrame(id);
	}, [liveCount]);
	const stats = STATS.map((s) =>
		s.live && liveCount != null
			? { ...s, value: `${liveCount}`, hint: "enabled in the current catalog" }
			: s,
	);
	return (
		<div className="flex h-full flex-col justify-start">
			<Reveal>
				<div className="mb-6 flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between">
					<p id="stats-headline" className="section-eyebrow-caps">
						Product facts
					</p>
					<p className="font-mono text-[10px] uppercase tracking-[0.18em] text-text-muted hidden sm:block">
						live catalog
					</p>
				</div>
			</Reveal>
			<ul className="grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-xl)] border border-border bg-border">
				{stats.map((stat, i) => (
					<li
						key={stat.label}
						className="relative bg-panel px-5 py-5 sm:py-6 transition-colors duration-200 ease-out hover:bg-surface/50"
					>
						{/* Ledger index */}
						<span
							aria-hidden="true"
							className="absolute right-4 top-4 font-mono text-[10px] tabular-nums text-text-muted"
						>
							0{i + 1}
						</span>
						<Reveal>
							<p className="text-[11px] font-mono uppercase tracking-[0.16em] text-text-muted">
								{stat.label}
							</p>
							<p
								aria-live="polite"
								aria-label={stat.live && liveCount != null ? `${liveCount}` : undefined}
								className="mt-2 font-geometric text-[1.875rem] font-medium leading-none tracking-tight tabular-nums text-text-bright sm:text-[2.125rem]"
							>
								{stat.live && liveLoading ? (
									<span className="block h-[1.875rem] w-14 animate-pulse rounded bg-surface-elevated motion-reduce:animate-none sm:h-[2.125rem]" aria-hidden="true" />
								) : stat.live && liveCount != null ? (
									<span aria-hidden="true">
										<NumberFlow value={displayCount} />
									</span>
								) : (
									stat.value
								)}
							</p>
							<p className="mt-2 text-[12px] leading-snug text-text-secondary">
								{stat.live && liveLoading ? (
									<span className="block h-3 w-24 animate-pulse rounded bg-surface-elevated motion-reduce:animate-none" aria-hidden="true" />
								) : (
									stat.hint
								)}
							</p>
						</Reveal>
					</li>
				))}
			</ul>
		</div>
	);
}
