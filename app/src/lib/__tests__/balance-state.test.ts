import { describe, expect, it } from "vitest";
import {
	BALANCE_STATE,
	balanceIsLow,
	balanceLoading,
	balanceStateLabel,
	balanceValue,
	deriveBalanceState,
} from "@/lib/balance-state";

const balance = { balanceCents: "50" } as never;

describe("deriveBalanceState", () => {
	it("is not-applicable when the balance cannot load", () => {
		expect(
			deriveBalanceState({
				canLoad: false,
				isLoading: true,
				isFetching: true,
				data: balance,
				error: null,
			}),
		).toMatchObject({ kind: BALANCE_STATE.NotApplicable });
	});

	it("is ready when data exists", () => {
		expect(
			deriveBalanceState({
				canLoad: true,
				isLoading: false,
				isFetching: false,
				data: balance,
				error: null,
			}),
		).toMatchObject({ kind: BALANCE_STATE.Ready, balance });
	});

	it("is hydrating while the first request is in flight", () => {
		expect(
			deriveBalanceState({
				canLoad: true,
				isLoading: true,
				isFetching: true,
				data: null,
				error: null,
			}),
		).toMatchObject({ kind: BALANCE_STATE.Hydrating });
	});

	it("is error, not zero, when the fetch fails", () => {
		const state = deriveBalanceState({
			canLoad: true,
			isLoading: false,
			isFetching: false,
			data: null,
			error: new Error("boom"),
		});
		expect(state.kind).toBe(BALANCE_STATE.Error);
		expect(balanceValue(state)).toBeNull();
	});
});

describe("derived views", () => {
	it("keeps the old null/loading contract", () => {
		const ready = deriveBalanceState({
			canLoad: true,
			isLoading: false,
			isFetching: false,
			data: balance,
			error: null,
		});
		expect(balanceValue(ready)).toBe(balance);
		expect(balanceLoading(ready)).toBe(false);
	});

	it("does not call an unknown balance low", () => {
		const error = deriveBalanceState({
			canLoad: true,
			isLoading: false,
			isFetching: false,
			data: null,
			error: new Error("boom"),
		});
		expect(balanceIsLow(error)).toBe(false);
	});

	it("flags a real balance below the threshold", () => {
		const ready = deriveBalanceState({
			canLoad: true,
			isLoading: false,
			isFetching: false,
			data: balance,
			error: null,
		});
		expect(balanceIsLow(ready, 1)).toBe(true);
		expect(balanceIsLow(ready, 0.25)).toBe(false);
	});

	it("has a label for every state", () => {
		expect(balanceStateLabel({ kind: BALANCE_STATE.NotApplicable })).toBe("No balance");
		expect(balanceStateLabel({ kind: BALANCE_STATE.Hydrating })).toBe("Loading balance");
		expect(balanceStateLabel({ kind: BALANCE_STATE.Error, error: new Error() })).toBe(
			"Balance unavailable",
		);
	});
});
