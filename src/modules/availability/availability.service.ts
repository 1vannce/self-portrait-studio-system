import "server-only";

import { z } from "zod";

import {
    getDayAvailability,
    studioDayBounds,
    type DayAvailability,
} from "@/db/studio-schedule";
import { studioDateSchema } from "@/schemas";

import {
    getBlockedDatesRepo,
    getHeldStartsRepo,
} from "./availability.repository";

export type { DayAvailability };

/** Longest range of blocked dates one call returns, enough for a calendar month view. */
export const MAX_BLOCKED_DATE_RANGE_DAYS = 62;

const DAY_MS = 24 * 60 * 60 * 1000;

const blockedDateRangeSchema = z
    .object({ from: studioDateSchema, to: studioDateSchema })
    .refine((range) => range.from <= range.to, {
        error: "The start date must be on or before the end date.",
        path: ["to"],
    })
    .refine(
        (range) =>
            (Date.parse(range.to) - Date.parse(range.from)) / DAY_MS <
            MAX_BLOCKED_DATE_RANGE_DAYS,
        {
            error: `Ask for at most ${MAX_BLOCKED_DATE_RANGE_DAYS} days of blocked dates at a time.`,
            path: ["to"],
        },
    );

/**
 * The start times of one studio day (Asia/Manila) and whether each is open,
 * already booked, or past. A blocked date has no start times.
 */
export async function getDayAvailabilityForDate(
    date: string,
    now: Date = new Date(),
): Promise<DayAvailability> {
    const day = studioDateSchema.parse(date);
    const { start, end } = studioDayBounds(day);

    const [blocked, heldStarts] = await Promise.all([
        getBlockedDatesRepo(day, day),
        getHeldStartsRepo(start, end),
    ]);

    return getDayAvailability({
        date: day,
        now,
        isBlocked: blocked.length > 0,
        heldStarts,
    });
}

/**
 * Availability for every studio day from `from` to `to`, both included, in
 * two queries. Use it to show a calendar window; the booking itself still
 * re-checks one day with `getDayAvailabilityForDate`.
 */
export async function getAvailabilityForRange(
    from: string,
    to: string,
    now: Date = new Date(),
): Promise<DayAvailability[]> {
    const range = blockedDateRangeSchema.parse({ from, to });
    const [blocked, heldStarts] = await Promise.all([
        getBlockedDatesRepo(range.from, range.to),
        getHeldStartsRepo(
            studioDayBounds(range.from).start,
            studioDayBounds(range.to).end,
        ),
    ]);

    const days: DayAvailability[] = [];
    for (
        let time = Date.parse(range.from);
        time <= Date.parse(range.to);
        time += DAY_MS
    ) {
        const date = new Date(time).toISOString().slice(0, 10);
        days.push(
            getDayAvailability({
                date,
                now,
                isBlocked: blocked.includes(date),
                heldStarts,
            }),
        );
    }
    return days;
}

/** Blocked dates from `from` to `to`, both included, so a calendar can grey them out. */
export async function getBlockedDates(
    from: string,
    to: string,
): Promise<string[]> {
    const range = blockedDateRangeSchema.parse({ from, to });
    return getBlockedDatesRepo(range.from, range.to);
}
