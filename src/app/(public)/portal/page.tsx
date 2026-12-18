import type { Metadata } from "next";

import PortalView from "@/modules/booking/portal/components/PortalView";

// Thin public route wrapper; the portal implementation lives in src/modules/booking/portal.
// /portal is allowlisted in src/lib/public-paths.ts and intentionally not indexed.

export const metadata: Metadata = {
    title: "Book a session | OH MEDIA",
    description: "Book a self-portrait studio session at OH MEDIA.",
    robots: {
        index: false,
        follow: false,
    },
    // The URL carries the personal booking token; never send it to other sites.
    referrer: "no-referrer",
};

export const dynamic = "force-dynamic";

export default async function PortalPage({
    searchParams,
}: {
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
    const { token } = await searchParams;
    return <PortalView token={token} />;
}
