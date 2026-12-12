import { describe, expect, it, vi } from "vitest";

vi.mock("../../config.js", () => ({ config: { OPENBROKER_API_KEY: "live-test-key-123456789", VENICE_API_KEY: "live-test-key-123456789" } }));
vi.mock("../../lib/logger.js", () => ({ logger: { info: vi.fn() } }));

import { getModelById, providerAvailable } from "../models.js";
import { buildFallbackChain } from "../fallback.js";

describe("free Gonka peers", () => {
	it("every free peer is available after the Oct 10 pause was lifted (2026-12-11)", () => {
		for (const id of ["deepseek-v4-flash-0731-openbroker", "zai-org-glm-5-3", "minimax-m2-7"]) {
			expect(providerAvailable(getModelById(id)!), `${id} should be available`).toBe(true);
		}
	});
	it("chains free peers so a degraded one never empties failover", () => {
		for (const primary of ["deepseek-v4-flash-0731-openbroker", "zai-org-glm-5-3", "minimax-m2-7"]) {
			const chain = buildFallbackChain(primary, [], true);
			expect(chain[0]).toBe(primary);
			expect(chain.length).toBeGreaterThan(1);
		}
	});
});
