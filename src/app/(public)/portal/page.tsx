import type { Metadata } from "next";

import PortalView from "@/modules/portal/components/PortalView";

// Thin public route wrapper; the portal implementation lives in src/modules/portal.
// /portal is allowlisted in src/lib/public-paths.ts and intentionally not indexed.

export const metadata: Metadata = {
    title: "Book a session | OH MEDIA",
    description: "Book a self-portrait studio session at OH MEDIA.",
    robots: {
        index: false,
        follow: false,
    },
};

export const dynamic = "force-dynamic";

export default function PortalPage() {
    return <PortalView />;
}
