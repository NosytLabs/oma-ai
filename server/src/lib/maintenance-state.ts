/**
 * Site maintenance state.
 *
 * Before this module, "is OMA in maintenance?" was a boolean read three ways:
 * the global gate (`settings?.maintenanceMode`), the admin GET
 * (`settings?.maintenanceMode ?? false`), and the public site-settings route.
 * The gate also carried a hand-written path-exemption list inline, and a DB
 * read failure was silently treated as "open". That last part is load-bearing
 * for availability, but it was never written down as policy.
 *
 * This module names the vocabulary and the policy in one place. The wire
 * shape stays a boolean.
 */

export const SITE_MAINTENANCE_STATE = {
	/** Normal operation. */
	Open: "open",
	/** An operator enabled maintenance. */
	Maintenance: "maintenance",
	/** The settings row could not be read; policy is fail-open. */
	Unknown: "unknown",
} as const;

export type SiteMaintenanceState =
	(typeof SITE_MAINTENANCE_STATE)[keyof typeof SITE_MAINTENANCE_STATE];

/**
 * Paths that must keep working during maintenance: auth (so operators can sign
 * in), admin (so maintenance can be turned off), health, metrics, and
 * well-known discovery.
 */
export const MAINTENANCE_EXEMPT_PREFIXES = [
	"/api/auth/",
	"/v1/admin",
	"/.well-known",
] as const;

export const MAINTENANCE_EXEMPT_PATHS = [
	"/v1/site-settings",
	"/health",
	"/v1/health",
	"/live",
	"/version",
	"/health/db",
	"/ready",
	"/v1/metrics",
] as const;

export function isMaintenanceExemptPath(path: string): boolean {
	if (MAINTENANCE_EXEMPT_PATHS.includes(path as (typeof MAINTENANCE_EXEMPT_PATHS)[number])) {
		return true;
	}
	return MAINTENANCE_EXEMPT_PREFIXES.some((prefix) => path.startsWith(prefix));
}

/**
 * Parse a settings row. A missing row means open (the app has never been
 * configured for maintenance); a `true` value means maintenance. Anything
 * unrecognised fails open, matching the gate's historical behavior.
 */
export function parseMaintenanceState(row: { maintenanceMode?: boolean | null } | null | undefined): SiteMaintenanceState {
	if (!row) return SITE_MAINTENANCE_STATE.Open;
	if (row.maintenanceMode === true) return SITE_MAINTENANCE_STATE.Maintenance;
	return SITE_MAINTENANCE_STATE.Open;
}

/** A failed settings read is explicitly unknown; policy is fail-open. */
export function maintenanceStateAfterReadFailure(): SiteMaintenanceState {
	return SITE_MAINTENANCE_STATE.Unknown;
}

/** Only an explicit maintenance state blocks requests. */
export function shouldBlockForMaintenance(state: SiteMaintenanceState): boolean {
	return state === SITE_MAINTENANCE_STATE.Maintenance;
}

/** Human/AX-readable label. */
export function maintenanceStateLabel(state: SiteMaintenanceState): string {
	switch (state) {
		case SITE_MAINTENANCE_STATE.Open:
			return "Open";
		case SITE_MAINTENANCE_STATE.Maintenance:
			return "Maintenance";
		case SITE_MAINTENANCE_STATE.Unknown:
			return "Unknown (fail-open)";
		default:
			return "Unknown";
	}
}
