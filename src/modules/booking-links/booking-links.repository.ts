import "server-only";

import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { z } from "zod";

import { ActionError } from "@/lib/actions";

import { getDb } from "@/db";
import { bookingLinks, customers, messengerContacts } from "@/db/schemas";
import { timestampSchema, uuidSchema } from "@/schemas";

const linkRowSchema = z.object({
    linkId: uuidSchema,
    customerId: uuidSchema.nullable(),
    messengerContactId: uuidSchema.nullable(),
    // Plain text: a stored name that fails the name rules must not break a valid link.
    customerName: z.string(),
    expiresAt: timestampSchema,
});

export type OpenBookingLink = z.infer<typeof linkRowSchema>;

export type InsertBookingLinkRepoInput = {
    tokenHash: string;
    expiresAt: Date;
    createdByStaffId: string | null;
    now: Date;
} & (
    | { customerId: string; messengerContactId?: never }
    | { messengerContactId: string; customerId?: never }
);

/**
 * Stores a new link and revokes the owner's earlier open ones in the same
 * transaction, so a customer or Messenger contact has one live link at a time.
 * The owner row is locked first, so two links issued at once run one after the
 * other.
 */
export async function insertBookingLinkRepo(
    input: InsertBookingLinkRepoInput,
): Promise<void> {
    const { now, tokenHash, expiresAt, createdByStaffId } = input;
    const db = getDb();
    await db.transaction(async (tx) => {
        if (input.customerId !== undefined) {
            const customerId = input.customerId;
            const [customer] = await tx
                .select({ id: customers.id })
                .from(customers)
                .where(eq(customers.id, customerId))
                .for("update");
            if (!customer) {
                throw new ActionError("NOT_FOUND", "Customer not found.");
            }

            await tx
                .update(bookingLinks)
                .set({ revokedAt: now })
                .where(
                    and(
                        eq(bookingLinks.customerId, customerId),
                        isNull(bookingLinks.usedAt),
                        isNull(bookingLinks.revokedAt),
                    ),
                );
            await tx.insert(bookingLinks).values({
                customerId,
                tokenHash,
                expiresAt,
                createdByStaffId,
            });
            return;
        }

        const messengerContactId = input.messengerContactId;
        const [contact] = await tx
            .select({ id: messengerContacts.id })
            .from(messengerContacts)
            .where(eq(messengerContacts.id, messengerContactId))
            .for("update");
        if (!contact) {
            throw new ActionError("NOT_FOUND", "Messenger contact not found.");
        }

        await tx
            .update(bookingLinks)
            .set({ revokedAt: now })
            .where(
                and(
                    eq(bookingLinks.messengerContactId, messengerContactId),
                    isNull(bookingLinks.usedAt),
                    isNull(bookingLinks.revokedAt),
                ),
            );
        await tx.insert(bookingLinks).values({
            messengerContactId,
            tokenHash,
            expiresAt,
            createdByStaffId,
        });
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
            customerId: bookingLinks.customerId,
            messengerContactId: bookingLinks.messengerContactId,
            customerName: sql<string>`coalesce(${customers.fullName}, ${messengerContacts.displayName}, '')`.as(
                "customer_name",
            ),
            expiresAt: bookingLinks.expiresAt,
        })
        .from(bookingLinks)
        .leftJoin(customers, eq(customers.id, bookingLinks.customerId))
        .leftJoin(
            messengerContacts,
            eq(messengerContacts.id, bookingLinks.messengerContactId),
        )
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
