import "server-only";

import { and, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";

import { getDb } from "@/db";
import { bookingLinks, customers } from "@/db/schemas";
import { nameSchema, timestampSchema, uuidSchema } from "@/schemas";

const linkRowSchema = z.object({
    linkId: uuidSchema,
    customerId: uuidSchema,
    customerName: nameSchema,
    expiresAt: timestampSchema,
});

export type OpenBookingLink = z.infer<typeof linkRowSchema>;

export async function insertBookingLinkRepo(input: {
    customerId: string;
    tokenHash: string;
    expiresAt: Date;
    createdByStaffId: string | null;
}): Promise<void> {
    const db = getDb();
    await db.insert(bookingLinks).values(input);
}

/** The link for a token hash, only while it is unused and not expired. */
export async function getOpenBookingLinkRepo(
    tokenHash: string,
    now: Date,
): Promise<OpenBookingLink | null> {
    const db = getDb();
    const [row] = await db
        .select({
            linkId: bookingLinks.id,
            customerId: customers.id,
            customerName: customers.fullName,
            expiresAt: bookingLinks.expiresAt,
        })
        .from(bookingLinks)
        .innerJoin(customers, eq(customers.id, bookingLinks.customerId))
        .where(
            and(
                eq(bookingLinks.tokenHash, tokenHash),
                isNull(bookingLinks.usedAt),
                gt(bookingLinks.expiresAt, now),
            ),
        )
        .limit(1);

    if (!row) {
        return null;
    }
    return linkRowSchema.parse(row);
}

/**
 * Marks a link used. Returns false when it was already used or has expired,
 * so two requests racing on one link cannot both book. Call it inside the
 * transaction that creates the reservation.
 */
export async function markBookingLinkUsedRepo(
    linkId: string,
    now: Date,
    db: Pick<ReturnType<typeof getDb>, "update"> = getDb(),
): Promise<boolean> {
    const rows = await db
        .update(bookingLinks)
        .set({ usedAt: now })
        .where(
            and(
                eq(bookingLinks.id, linkId),
                isNull(bookingLinks.usedAt),
                gt(bookingLinks.expiresAt, now),
            ),
        )
        .returning({ id: bookingLinks.id });

    return rows.length === 1;
}
