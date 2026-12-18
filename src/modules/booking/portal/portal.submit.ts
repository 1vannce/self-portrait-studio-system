import type { CreateBookingDTO } from "@/schemas";

import { toStartTime, toStudioDateString } from "./portal.schedule";
import type { PortalDraft, PortalSchedule } from "./portal.types";

/**
 * Turns the portal draft into the booking request the server checks. It sends
 * only choices, never prices or the customer: the server reads those from the
 * token and the database. Returns null when no time is picked yet.
 */
export function toBookingInput(
    token: string,
    draft: PortalDraft,
    schedule: PortalSchedule,
): CreateBookingDTO | null {
    if (draft.day === null || !draft.time) {
        return null;
    }

    let occasion: string | null = draft.occasion.trim();
    if (occasion.length === 0) {
        occasion = null;
    }

    return {
        token,
        packageId: draft.packageId,
        date: toStudioDateString(schedule, draft.day),
        startTime: toStartTime(draft.time),
        extended: draft.extended,
        name: draft.name.trim(),
        email: draft.email.trim(),
        guests: { ...draft.guests },
        backdrops: [...draft.backdrops],
        occasion,
        // The add-on picker is an on/off toggle, so each chosen add-on is one unit.
        addons: draft.addonIds.map((addonId) => ({ addonId, quantity: 1 })),
    };
}
