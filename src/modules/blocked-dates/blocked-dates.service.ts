import "server-only";

import { studioDayBounds, toStudioDate } from "@/db/studio-schedule";
import { ActionError, isUniqueViolation } from "@/lib/actions";
import {
    CreateBlockedDateDTO,
    uuidSchema,
    type ResponseBlockedDateDTO,
} from "@/schemas";

import {
    deleteBlockedDateRepo,
    getConfirmedStartsRepo,
    insertBlockedDateRepo,
    listBlockedDatesRepo,
    type BlockedDateMutationContext,
} from "./blocked-dates.repository";

/** A blocked date and how many confirmed reservations are still on it. */
export type BlockedDateRecord = ResponseBlockedDateDTO & {
    confirmedReservations: number;
};

/**
 * Today's and later blocked dates, soonest first. Blocking a date stops new
 * reservations only, so each one says how many are left for staff to move.
 */
export async function listUpcomingBlockedDates(
    now: Date = new Date(),
): Promise<BlockedDateRecord[]> {
    const today = toStudioDate(now);
    const [dates, starts] = await Promise.all([
        listBlockedDatesRepo(today),
        getConfirmedStartsRepo(studioDayBounds(today).start),
    ]);

    const countByDate = new Map<string, number>();
    for (const start of starts) {
        const date = toStudioDate(start);
        countByDate.set(date, (countByDate.get(date) ?? 0) + 1);
    }

    return dates.map((item) => ({
        ...item,
        confirmedReservations: countByDate.get(item.date) ?? 0,
    }));
}

/** Blocks today or a later date, so no new reservation can start on it. */
export async function blockDate(
    input: CreateBlockedDateDTO,
    actor: BlockedDateMutationContext,
    now: Date = new Date(),
): Promise<ResponseBlockedDateDTO> {
    const data = CreateBlockedDateDTO.parse(input);
    if (data.date < toStudioDate(now)) {
        throw new ActionError(
            "VALIDATION_ERROR",
            "Pick today or a later date.",
        );
    }

    try {
        return await insertBlockedDateRepo(data, actor);
    } catch (error) {
        if (isUniqueViolation(error)) {
            throw new ActionError("CONFLICT", "That date is already blocked.");
        }
        throw error;
    }
}

/** Opens a blocked date again. Past ones stay as a record. */
export async function unblockDate(
    id: string,
    actor: BlockedDateMutationContext,
    now: Date = new Date(),
): Promise<ResponseBlockedDateDTO> {
    const blockedDateId = uuidSchema.parse(id);
    const today = toStudioDate(now);

    const removed = await deleteBlockedDateRepo(
        blockedDateId,
        (current) => {
            if (current.date < today) {
                throw new ActionError(
                    "CONFLICT",
                    "A past blocked date cannot be changed.",
                );
            }
        },
        actor,
    );
    if (!removed) {
        throw new ActionError("CONFLICT", "That date is no longer blocked.");
    }
    return removed;
}
