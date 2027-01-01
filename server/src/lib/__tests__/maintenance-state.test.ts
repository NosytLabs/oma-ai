import { describe, expect, it } from "vitest";
import {
	SITE_MAINTENANCE_STATE,
	isMaintenanceExemptPath,
	maintenanceStateAfterReadFailure,
	maintenanceStateLabel,
	parseMaintenanceState,
	shouldBlockForMaintenance,
} from "../maintenance-state.js";

describe("parseMaintenanceState", () => {
	it("treats a missing row as open", () => {
		expect(parseMaintenanceState(null)).toBe(SITE_MAINTENANCE_STATE.Open);
	});

	it("treats false as open", () => {
		expect(parseMaintenanceState({ maintenanceMode: false })).toBe(
			SITE_MAINTENANCE_STATE.Open,
		);
	});

	it("treats true as maintenance", () => {
		expect(parseMaintenanceState({ maintenanceMode: true })).toBe(
			SITE_MAINTENANCE_STATE.Maintenance,
		);
	});
});

describe("unknown state", () => {
	it("fails open", () => {
		const state = maintenanceStateAfterReadFailure();
		expect(state).toBe(SITE_MAINTENANCE_STATE.Unknown);
		expect(shouldBlockForMaintenance(state)).toBe(false);
	});
});

describe("exempt paths", () => {
	it("keeps auth, admin, health, and well-known reachable", () => {
		for (const path of [
			"/api/auth/sign-in",
			"/v1/admin/site-settings",
			"/health",
			"/v1/health",
			"/live",
			"/version",
			"/health/db",
			"/ready",
			"/v1/metrics",
			"/v1/site-settings",
			"/.well-known/oauth",
		]) {
			expect(isMaintenanceExemptPath(path)).toBe(true);
		}
	});

	it("does not exempt ordinary API traffic", () => {
		expect(isMaintenanceExemptPath("/v1/chat/completions")).toBe(false);
		expect(isMaintenanceExemptPath("/v1/deposit")).toBe(false);
	});
});

describe("labels", () => {
	it("labels every state", () => {
		expect(maintenanceStateLabel(SITE_MAINTENANCE_STATE.Open)).toBe("Open");
		expect(maintenanceStateLabel(SITE_MAINTENANCE_STATE.Maintenance)).toBe("Maintenance");
		expect(maintenanceStateLabel(SITE_MAINTENANCE_STATE.Unknown)).toContain("fail-open");
	});
});
