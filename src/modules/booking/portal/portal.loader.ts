import "server-only";

import { createRateLimiter, getClientIp } from "@/lib/rate-limit";

import { getActiveAddons } from "../../addon/addon.service";
import { getAvailabilityForRange } from "../../availability/availability.service";
import { resolveBookingLink } from "../../booking-links/booking-links.service";
import { hasUnfilledPlaceholder } from "../../messenger/messenger.rules";
import { getActivePackages } from "../../package/package.service";
import { getScheduleWindow, toPortalInitialData } from "./portal.data";
import type { PortalInitialData } from "./portal.types";

/**
 * Server-side data loading for /portal. The token decides who is booking, so
 * it is checked here before any catalog or availability data is read. Never
 * log the raw token.
 */
export type PortalLoadResult =
    | { status: "ready"; data: PortalInitialData; token: string }
    /** Malformed, unknown, expired, revoked, or used: deliberately not told apart. */
    | { status: "invalid" }
    | { status: "rate_limited" }
    /** No package can be booked right now. */
    | { status: "unavailable" };

const LOOKUP_LIMIT = 30;
const LOOKUP_WINDOW_MS = 10 * 60 * 1000;

const lookupLimiter = createRateLimiter({
    limit: LOOKUP_LIMIT,
    windowMs: LOOKUP_WINDOW_MS,
});

export async function loadPortal(
    token: string | string[] | undefined,
    now: Date = new Date(),
): Promise<PortalLoadResult> {
    if (typeof token !== "string" || token.length === 0) {
        return { status: "invalid" };
    }

    const ip = await getClientIp();
    if (!lookupLimiter.hit(ip, now.getTime())) {
        return { status: "rate_limited" };
    }

    const link = await resolveBookingLink(token, now);
    if (!link) {
        return { status: "invalid" };
    }

    const window = getScheduleWindow(now);
    const [packages, addons, days] = await Promise.all([
        getActivePackages(),
        getActiveAddons(),
        getAvailabilityForRange(window.from, window.to, now),
    ]);
    if (!packages.some((pack) => !pack.isQuoteOnly)) {
        return { status: "unavailable" };
    }

    // A contact saved before placeholders were filtered may still hold one, so
    // ask for a name instead. A linked customer keeps the name on file, because
    // booking ignores the name typed on a customer link.
    let customerName = link.customerName;
    if (link.customerId === null && hasUnfilledPlaceholder(customerName)) {
        customerName = "";
    }

    const data = toPortalInitialData({
        customerName,
        isMessengerContact: link.customerId === null,
        linkExpiresAt: link.expiresAt,
        now,
        packages,
        addons,
        window,
        days,
        mapboxToken: process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN ?? "",
        messengerUrl: process.env.NEXT_PUBLIC_MESSENGER_URL ?? "https://m.me/",
    });

    return { status: "ready", data, token };
}
