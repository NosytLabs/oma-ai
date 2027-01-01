/**
 * The balance card state machine.
 *
 * `balance: BalanceResponse | null` used to mean five different things
 * (signed out, demo, disabled, loading, fetch error), and three consumers
 * reinterpreted null independently — the toolbar showed "unavailable", the
 * playground guarded `balance != null && !loading`, and `balanceToDollars(null)`
 * returned 0. The documented "$0.00 flash" bug was that divergence happening.
 *
 * This module names the states once. `balance` and `loading` stay as derived
 * views so every existing consumer keeps its contract; new consumers can read
 * `state` and stop guessing what null means.
 */

import type { BalanceResponse } from "@/lib/api";

export const BALANCE_STATE = {
	/** Signed out, demo, disabled, or no user — no balance exists to show. */
	NotApplicable: "not-applicable",
	/** The first request is in flight and there is no cached value. */
	Hydrating: "hydrating",
	/** A balance is available. */
	Ready: "ready",
	/** The fetch failed; the value is unknown, not zero. */
	Error: "error",
} as const;

export type BalanceState = (typeof BALANCE_STATE)[keyof typeof BALANCE_STATE];

export interface BalanceReadyState {
	kind: typeof BALANCE_STATE.Ready;
	balance: BalanceResponse;
}

export interface BalanceErrorState {
	kind: typeof BALANCE_STATE.Error;
	error: Error;
}

export type BalanceMachineState =
	| { kind: typeof BALANCE_STATE.NotApplicable }
	| { kind: typeof BALANCE_STATE.Hydrating }
	| BalanceReadyState
	| BalanceErrorState;

export function deriveBalanceState(input: {
	canLoad: boolean;
	isLoading: boolean;
	isFetching: boolean;
	data: BalanceResponse | null | undefined;
	error: Error | null | undefined;
}): BalanceMachineState {
	if (!input.canLoad) return { kind: BALANCE_STATE.NotApplicable };
	if (input.error) return { kind: BALANCE_STATE.Error, error: input.error };
	if (input.data) return { kind: BALANCE_STATE.Ready, balance: input.data };
	if (input.isLoading || input.isFetching) return { kind: BALANCE_STATE.Hydrating };
	return { kind: BALANCE_STATE.Hydrating };
}

/** Compatibility view: the balance, or null when it is not known. */
export function balanceValue(state: BalanceMachineState): BalanceResponse | null {
	return state.kind === BALANCE_STATE.Ready ? state.balance : null;
}

/** Compatibility view: true only on the first load. */
export function balanceLoading(state: BalanceMachineState): boolean {
	return state.kind === BALANCE_STATE.Hydrating;
}

/** True only when a real balance is known and below the threshold. */
export function balanceIsLow(state: BalanceMachineState, thresholdDollars = 1): boolean {
	if (state.kind !== BALANCE_STATE.Ready) return false;
	const cents = Number.parseFloat(state.balance.balanceCents ?? "0");
	if (!Number.isFinite(cents)) return false;
	return cents / 100 < thresholdDollars;
}

/** Human/AX-readable label for the state. */
export function balanceStateLabel(state: BalanceMachineState): string {
	switch (state.kind) {
		case BALANCE_STATE.NotApplicable:
			return "No balance";
		case BALANCE_STATE.Hydrating:
			return "Loading balance";
		case BALANCE_STATE.Ready:
			return "Balance available";
		case BALANCE_STATE.Error:
			return "Balance unavailable";
		default:
			return "Unknown";
	}
}
