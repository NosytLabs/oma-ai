"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/lib/hooks/useAuth";
import { api, type BalanceResponse } from "@/lib/api";
import { isAuthError } from "@/lib/api/client";
import {
	type BalanceMachineState,
	balanceIsLow,
	balanceLoading,
	balanceStateLabel,
	balanceValue,
	deriveBalanceState,
} from "@/lib/balance-state";

/**
	* Live credit balance for the playground. Polls `/v1/balance` every 120 s via
	* React Query so the toolbar pill and the low-balance warning stay current
	* without hammering the API. Returns null when unauthenticated and surfaces
	* a `loading` flag for the first paint.
	*
	* On a 401 (expired session / signed-out wallet), surfaces a one-time toast
	* and clears the pill so the user knows to reconnect — previously the pill
	* silently disappeared which looked like a billing bug.
	*/
export function useBalance({ enabled = true }: { enabled?: boolean } = {}): {
	state: BalanceMachineState;
	stateLabel: string;
	balance: BalanceResponse | null;
	loading: boolean;
	/** True only when a known balance is below $1. */
	isLow: boolean;
	error?: Error | null;
	refresh: () => Promise<void>;
} {
	const { isAuthenticated, isDemo, isReady, user } = useAuth();
	const canLoadBalance = enabled && isReady && isAuthenticated && !isDemo && !!user?.id;
	const toast = useToast();

	const query = useQuery({
		queryKey: ["balance", user?.id],
		queryFn: () => api.balance.get(),
		enabled: canLoadBalance,
		// Slower polling (120s) and stop on auth errors — the old 30s +
		// auto-refetch-on-fail created an infinite 401 loop.
		refetchInterval: query => isAuthError(query.state.error) ? false : 120_000,
		staleTime: 120_000,
		retry: false,
	});

	// 401/403: show a single toast then stop hammering the endpoint.
	// The old code called query.refetch() in the effect which caused an
	// infinite loop (refetch → 401 → refetch → ...). We also removed
	// `query` / `toast` from the deps array to prevent a second re-render
	// loop: toast.error() triggers a state change which... *might* create
	// new refs for those objects, re-firing the effect, re-calling toast,
	// etc. Keeping only `query.error` makes the effect fire exactly once
	// per error value.
	const shownRef = useRef(false);
	useEffect(() => {
		if (query.error && isAuthError(query.error) && !shownRef.current) {
			shownRef.current = true;
			toast.error("Session expired — sign in again");
		}
	}, [query.error, toast]);
	useEffect(() => {
		if (canLoadBalance && query.isSuccess) shownRef.current = false;
	}, [canLoadBalance, query.isSuccess]);

	const state = deriveBalanceState({
		canLoad: canLoadBalance,
		isLoading: query.isLoading,
		isFetching: query.isFetching,
		data: query.data ?? null,
		error: query.error,
	});
	const balance = balanceValue(state);
	const loading = balanceLoading(state);
	const isLow = balanceIsLow(state, 1);
	const refresh = async () => {
		if (!canLoadBalance) return;
		await query.refetch();
	};

	return {
		state,
		stateLabel: balanceStateLabel(state),
		balance,
		loading,
		isLow,
		refresh,
		error: query.error,
	};
}

/** Convert a BalanceResponse (cents string) to a numeric dollar value. */
export function balanceToDollars(b: BalanceResponse | null): number {
	if (!b) return 0;
	return parseFloat(b.balanceCents ?? "0") / 100;
}

/** Format a dollar value as a compact string for the toolbar pill.
	*  Returns '—' for null/negative so the pill renders something visible
	*  instead of "0.00 cr" when the balance isn't known yet. */
export function formatCreditsShort(value: number | null | undefined): string {
	if (value == null || !Number.isFinite(value) || value < 0) return "—";
	const credits = Math.round(value * 100);
	if (credits >= 1000)
		return `${(credits / 1000).toFixed(credits >= 10_000 ? 0 : 1)}k cr`;
	return `${credits} cr`;
}
