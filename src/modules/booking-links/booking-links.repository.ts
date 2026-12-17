import "server-only";

import { and, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";

import { ActionError } from "@/lib/actions";

import { getDb } from "@/db";
import { bookingLinks, customers } from "@/db/schemas";
import { timestampSchema, uuidSchema } from "@/schemas";

const linkRowSchema = z.object({
    linkId: uuidSchema,
    customerId: uuidSchema,
    // Plain text: a stored name that fails the name rules must not break a valid link.
    customerName: z.string(),
    expiresAt: timestampSchema,
});

export type OpenBookingLink = z.infer<typeof linkRowSchema>;

/**
 * Stores a new link and revokes the customer's earlier open ones in the same
 * transaction, so a customer has one live link at a time. The customer row is
 * locked first, so two links issued at once run one after the other.
 */
export async function insertBookingLinkRepo(input: {
    customerId: string;
    tokenHash: string;
    expiresAt: Date;
    createdByStaffId: string | null;
    now: Date;
}): Promise<void> {
    const { now, ...values } = input;
    const db = getDb();
    await db.transaction(async (tx) => {
        const [customer] = await tx
            .select({ id: customers.id })
            .from(customers)
            .where(eq(customers.id, values.customerId))
            .for("update");
        if (!customer) {
            throw new ActionError("NOT_FOUND", "Customer not found.");
        }

        await tx
            .update(bookingLinks)
            .set({ revokedAt: now })
            .where(
                and(
                    eq(bookingLinks.customerId, values.customerId),
                    isNull(bookingLinks.usedAt),
                    isNull(bookingLinks.revokedAt),
                ),
            );
        await tx.insert(bookingLinks).values(values);
    });
}

/** The link for a token hash, only while it is unused, not revoked, and not expired. */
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
                isNull(bookingLinks.revokedAt),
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
 * Marks a link used. Returns false when it was already used, was revoked, or has expired,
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
                isNull(bookingLinks.revokedAt),
                gt(bookingLinks.expiresAt, now),
            ),
        )
        .returning({ id: bookingLinks.id });

    return rows.length === 1;
}
