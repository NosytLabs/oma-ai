"use client";

/**
 * AnimationPauseGate — pauses the site's continuous CSS animations while
 * they are off-screen or the tab is hidden.
 *
 * The PulseLines sweep (.pulse-lines-bg — pl-sweep, 7s linear infinite)
 * and the skeleton shimmer (.skeleton-sweep — shimmer-sweep, 1.8s linear
 * infinite) otherwise keep compositing forever: in backgrounded tabs and
 * in sections far below the fold. This gate toggles two classes that
 * globals.css maps to `animation-play-state: paused`:
 *
 *   - `anim-offscreen` on each animated element while an
 *     IntersectionObserver reports it outside the viewport;
 *   - `anim-tab-hidden` on <html> while the document is hidden.
 *
 * Nothing changes while an element is visible in a foreground tab, and
 * the prefers-reduced-motion rules are untouched — they set
 * `animation: none`, where play-state is inert.
 *
 * Skeletons mount and unmount constantly (route loading states, chat),
 * so a MutationObserver starts observing targets added after mount and
 * stops observing removed ones.
 *
 * Renders nothing. Mounted once in the root layout.
 */

import { useEffect } from "react";

const TARGET_SELECTOR = ".pulse-lines-bg, .skeleton-sweep";
const OFFSCREEN_CLASS = "anim-offscreen";
const TAB_HIDDEN_CLASS = "anim-tab-hidden";

export function AnimationPauseGate() {
	useEffect(() => {
		const root = document.documentElement;

		const syncTabVisibility = () => {
			root.classList.toggle(TAB_HIDDEN_CLASS, document.hidden);
		};
		syncTabVisibility();
		document.addEventListener("visibilitychange", syncTabVisibility);

		let observer: IntersectionObserver | null = null;
		let mutationObserver: MutationObserver | null = null;
		const observed = new Set<Element>();

		if (typeof IntersectionObserver !== "undefined") {
			observer = new IntersectionObserver((entries) => {
				for (const entry of entries) {
					entry.target.classList.toggle(OFFSCREEN_CLASS, !entry.isIntersecting);
				}
			});

			const watch = (el: Element) => {
				if (observed.has(el)) return;
				observed.add(el);
				observer?.observe(el);
			};
			const unwatch = (el: Element) => {
				if (!observed.delete(el)) return;
				observer?.unobserve(el);
				el.classList.remove(OFFSCREEN_CLASS);
			};
			const eachTarget = (node: Node, fn: (el: Element) => void) => {
				if (!(node instanceof Element)) return;
				if (node.matches(TARGET_SELECTOR)) fn(node);
				node.querySelectorAll(TARGET_SELECTOR).forEach(fn);
			};

			document.querySelectorAll(TARGET_SELECTOR).forEach(watch);

			if (typeof MutationObserver !== "undefined" && document.body) {
				mutationObserver = new MutationObserver((mutations) => {
					for (const mutation of mutations) {
						mutation.addedNodes.forEach((node) => eachTarget(node, watch));
						mutation.removedNodes.forEach((node) => eachTarget(node, unwatch));
					}
				});
				mutationObserver.observe(document.body, { childList: true, subtree: true });
			}
		}

		return () => {
			document.removeEventListener("visibilitychange", syncTabVisibility);
			root.classList.remove(TAB_HIDDEN_CLASS);
			observer?.disconnect();
			mutationObserver?.disconnect();
		};
	}, []);

	return null;
}
