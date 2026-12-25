import "server-only";

import { toStudioDate } from "@/db/studio-schedule";
import { ActionError } from "@/lib/actions";

import { getBlockedDates } from "../availability/availability.service";
import { listConfirmedStartsRepo } from "./reservation.repository";
import { closingNoShowWindow } from "./reservation.rules";
import { takeReservationStep } from "./reservation.service";

export type ClosingNoShowResult = {
    /** Reservations changed to no-show. */
    marked: number;
    /** Left alone: the studio was closed that day, or staff changed it first. */
    skipped: number;
    /** Could not be saved. The next run tries them again. */
    failed: number;
};

/**
 * Marks reservations still confirmed after closing as no-shows. Each one is
 * locked, checked again, and saved with its audit entry on its own, so running
 * this twice changes nothing more and one failure does not stop the rest.
 */
export async function markClosingNoShows(
    now: Date = new Date(),
): Promise<ClosingNoShowResult> {
    const { from, to } = closingNoShowWindow(now);
    const [candidates, blockedDates] = await Promise.all([
        listConfirmedStartsRepo(from, to),
        getBlockedDates(toStudioDate(from), toStudioDate(to)),
    ]);

    const result: ClosingNoShowResult = { marked: 0, skipped: 0, failed: 0 };
    for (const { id, scheduledAt } of candidates) {
        // Nobody could arrive on a day the studio was closed.
        if (blockedDates.includes(toStudioDate(scheduledAt))) {
            result.skipped += 1;
            continue;
        }
        try {
            await takeReservationStep(
                id,
                "mark_no_show",
                { actorId: null },
                now,
            );
            result.marked += 1;
        } catch (error) {
            if (error instanceof ActionError && error.code === "CONFLICT") {
                result.skipped += 1;
                continue;
            }
            result.failed += 1;
            console.error("Closing no-show failed for reservation", id);
        }
    }
    return result;
}
