// Auth-gated product surface — render at request time only.
export const dynamic = "force-dynamic";

import "../app-pages.css";
import type { Metadata } from "next";
import { MotionProvider } from "@/lib/animation/MotionProvider";

export const metadata: Metadata = {
	title: "Settings — account, theme & sessions",
	description:
		"Manage your OMA account — profile, theme, sessions, privacy export, and danger-zone actions.",
	alternates: { canonical: "/settings" },
	robots: { index: false, follow: false },
};

export default function SettingsLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	return <MotionProvider>{children}</MotionProvider>;
}
