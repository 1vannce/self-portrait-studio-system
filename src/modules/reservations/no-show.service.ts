import "server-only";

import { toStudioDate } from "@/db/studio-schedule";
import { ActionError } from "@/lib/actions";

import { getBlockedDates } from "../availability/availability.service";
import {
    listHeldReservationsRepo,
    type HeldReservation,
} from "./reservation.repository";
import { closingNoShowWindow } from "./reservation.rules";
import { applyReservationStep } from "./reservation.service";

export type ClosingNoShowResult = {
    /** Reservations changed to no-show. */
    marked: number;
    /** Left alone because it is not a clear no-show, or staff changed it first. */
    skipped: number;
    /** Could not be saved. The next run tries them again. */
    failed: number;
};

function customerDay(reservation: HeldReservation): string {
    return `${reservation.customerId} ${toStudioDate(reservation.scheduledAt)}`;
}

/**
 * Marks reservations still confirmed after closing as no-shows. Each one is
 * locked, checked again, and saved with its audit entry on its own, so running
 * this twice changes nothing more and one failure does not stop the rest.
 */
export async function markClosingNoShows(
    now: Date = new Date(),
): Promise<ClosingNoShowResult> {
    const { from, to } = closingNoShowWindow(now);
    const [held, blockedDates] = await Promise.all([
        listHeldReservationsRepo(from, to),
        getBlockedDates(toStudioDate(from), toStudioDate(to)),
    ]);
    const confirmed = held.filter((item) => item.status === "confirmed");
    // Every other held status means the customer was in the studio that day.
    const arrived = new Set(
        held.filter((item) => item.status !== "confirmed").map(customerDay),
    );

    const result: ClosingNoShowResult = { marked: 0, skipped: 0, failed: 0 };
    for (const reservation of confirmed) {
        // Nobody could arrive on a day the studio was closed.
        if (blockedDates.includes(toStudioDate(reservation.scheduledAt))) {
            result.skipped += 1;
            continue;
        }
        // An extension is a second reservation. If only the first was checked
        // in, the customer did come, so staff settle the second by hand.
        if (arrived.has(customerDay(reservation))) {
            result.skipped += 1;
            continue;
        }
        try {
            await applyReservationStep(
                reservation.id,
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
            let name = "unknown";
            if (error instanceof Error) {
                name = error.name;
            }
            console.error("Closing no-show failed", reservation.id, name);
        }
    }
    return result;
}
