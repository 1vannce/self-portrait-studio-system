import "server-only";

import { and, asc, gte, lt, lte, notInArray } from "drizzle-orm";
import { z } from "zod";

import { getDb } from "@/db";
import {
    blockedDates,
    RELEASED_RESERVATION_STATUSES,
    reservations,
} from "@/db/schemas";
import { studioDateSchema, timestampSchema } from "@/schemas";

const blockedDateRowsSchema = z.array(z.object({ date: studioDateSchema }));
const heldStartRowsSchema = z.array(z.object({ scheduledAt: timestampSchema }));

/** Blocked dates from `from` to `to`, both included, oldest first. */
export async function getBlockedDatesRepo(
    from: string,
    to: string,
): Promise<string[]> {
    const db = getDb();
    const rows = await db
        .select({ date: blockedDates.date })
        .from(blockedDates)
        .where(and(gte(blockedDates.date, from), lte(blockedDates.date, to)))
        .orderBy(asc(blockedDates.date));

    return blockedDateRowsSchema.parse(rows).map((row) => row.date);
}

/**
 * Start instants, from `from` (included) to `to` (not included), of
 * reservations that still hold their time slot.
 */
export async function getHeldStartsRepo(from: Date, to: Date): Promise<Date[]> {
    const db = getDb();
    const rows = await db
        .select({ scheduledAt: reservations.scheduledAt })
        .from(reservations)
        .where(
            and(
                gte(reservations.scheduledAt, from),
                lt(reservations.scheduledAt, to),
                notInArray(reservations.status, [
                    ...RELEASED_RESERVATION_STATUSES,
                ]),
            ),
        )
        .orderBy(asc(reservations.scheduledAt));

    return heldStartRowsSchema.parse(rows).map((row) => row.scheduledAt);
}
