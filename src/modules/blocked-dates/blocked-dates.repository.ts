import "server-only";

import { and, asc, eq, gte } from "drizzle-orm";
import { z } from "zod";

import { getDb } from "@/db";
import { blockedDates, reservations } from "@/db/schemas";
import {
    CreateBlockedDateDTO,
    ResponseBlockedDateDTO,
    timestampSchema,
    uuidSchema,
} from "@/schemas";

import { insertAuditLogRepo } from "../audit-log/audit-log.repository";

export type BlockedDateMutationContext = { actorId: string };

const startRowsSchema = z.array(z.object({ scheduledAt: timestampSchema }));

/** Blocked dates on or after `from`, soonest first. */
export async function listBlockedDatesRepo(
    from: string,
): Promise<ResponseBlockedDateDTO[]> {
    const rows = await getDb()
        .select()
        .from(blockedDates)
        .where(gte(blockedDates.date, from))
        .orderBy(asc(blockedDates.date));

    return rows.map((row) => ResponseBlockedDateDTO.parse(row));
}

/** Start instants of confirmed reservations from `from` on. */
export async function getConfirmedStartsRepo(from: Date): Promise<Date[]> {
    const rows = await getDb()
        .select({ scheduledAt: reservations.scheduledAt })
        .from(reservations)
        .where(
            and(
                gte(reservations.scheduledAt, from),
                eq(reservations.status, "confirmed"),
            ),
        );

    return startRowsSchema.parse(rows).map((row) => row.scheduledAt);
}

/** Blocks a date. A date that is already blocked fails on its unique column. */
export async function insertBlockedDateRepo(
    input: CreateBlockedDateDTO,
    context: BlockedDateMutationContext,
): Promise<ResponseBlockedDateDTO> {
    const values = CreateBlockedDateDTO.parse(input);

    return getDb().transaction(async (tx) => {
        const [row] = await tx.insert(blockedDates).values(values).returning();
        const created = ResponseBlockedDateDTO.parse(row);

        await insertAuditLogRepo(
            {
                staffId: context.actorId,
                action: "create",
                tableName: "blocked_dates",
                recordId: created.id,
                oldValues: null,
                newValues: { date: created.date, reason: created.reason },
            },
            tx,
        );
        return created;
    });
}

/**
 * Unblocks a date by deleting its row, and keeps what it was in the audit log.
 * `check` gets the locked row and throws to refuse. Returns null when the row
 * does not exist.
 */
export async function deleteBlockedDateRepo(
    id: string,
    check: (current: ResponseBlockedDateDTO) => void,
    context: BlockedDateMutationContext,
): Promise<ResponseBlockedDateDTO | null> {
    const blockedDateId = uuidSchema.parse(id);

    return getDb().transaction(async (tx) => {
        const [row] = await tx
            .select()
            .from(blockedDates)
            .where(eq(blockedDates.id, blockedDateId))
            .limit(1)
            .for("update");
        if (!row) {
            return null;
        }

        const current = ResponseBlockedDateDTO.parse(row);
        check(current);

        await tx.delete(blockedDates).where(eq(blockedDates.id, blockedDateId));
        await insertAuditLogRepo(
            {
                staffId: context.actorId,
                action: "deactivate",
                tableName: "blocked_dates",
                recordId: current.id,
                oldValues: { date: current.date, reason: current.reason },
                newValues: null,
            },
            tx,
        );
        return current;
    });
}
