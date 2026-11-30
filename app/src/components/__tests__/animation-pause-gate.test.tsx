import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render } from "@testing-library/react";
import { AnimationPauseGate } from "../animation-pause-gate";

/**
 * Controllable IntersectionObserver double: records observed elements and
 * lets each test deliver intersection entries on demand. (The shared
 * setup stub reports everything intersecting on observe(), which can't
 * exercise the pause path.)
 */
let deliverEntries: ((entries: IntersectionObserverEntry[]) => void) | null = null;
const observedEls = new Set<Element>();

class FakeIntersectionObserver {
	constructor(callback: IntersectionObserverCallback) {
		deliverEntries = (entries) => callback(entries, this as unknown as IntersectionObserver);
	}
	observe(el: Element) {
		observedEls.add(el);
	}
	unobserve(el: Element) {
		observedEls.delete(el);
	}
	disconnect() {
		observedEls.clear();
	}
	takeRecords(): IntersectionObserverEntry[] {
		return [];
	}
}

function entry(target: Element, isIntersecting: boolean): IntersectionObserverEntry {
	return { target, isIntersecting } as IntersectionObserverEntry;
}

function setDocumentHidden(hidden: boolean) {
	Object.defineProperty(document, "hidden", {
		configurable: true,
		get: () => hidden,
	});
	document.dispatchEvent(new Event("visibilitychange"));
}

describe("AnimationPauseGate", () => {
	beforeEach(() => {
		deliverEntries = null;
		observedEls.clear();
		vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		setDocumentHidden(false);
		document.documentElement.classList.remove("anim-tab-hidden");
		document.body.innerHTML = "";
	});

	it("pauses a skeleton sweep while off-screen and resumes it in view", () => {
		const el = document.createElement("div");
		el.className = "skeleton-sweep";
		document.body.appendChild(el);

		render(<AnimationPauseGate />);
		expect(observedEls.has(el)).toBe(true);
		expect(el.classList.contains("anim-offscreen")).toBe(false);

		act(() => deliverEntries?.([entry(el, false)]));
		expect(el.classList.contains("anim-offscreen")).toBe(true);

		act(() => deliverEntries?.([entry(el, true)]));
		expect(el.classList.contains("anim-offscreen")).toBe(false);
	});

	it("flags <html> while the tab is hidden and clears it when visible", () => {
		render(<AnimationPauseGate />);
		expect(document.documentElement.classList.contains("anim-tab-hidden")).toBe(false);

		act(() => setDocumentHidden(true));
		expect(document.documentElement.classList.contains("anim-tab-hidden")).toBe(true);

		act(() => setDocumentHidden(false));
		expect(document.documentElement.classList.contains("anim-tab-hidden")).toBe(false);
	});

	it("starts observing targets added after mount (skeletons mount dynamically)", async () => {
		render(<AnimationPauseGate />);

		const el = document.createElement("div");
		el.className = "pulse-lines-bg";
		act(() => {
			document.body.appendChild(el);
		});
		// jsdom delivers MutationObserver callbacks asynchronously.
		await vi.waitFor(() => expect(observedEls.has(el)).toBe(true));

		act(() => deliverEntries?.([entry(el, false)]));
		expect(el.classList.contains("anim-offscreen")).toBe(true);
	});
});
