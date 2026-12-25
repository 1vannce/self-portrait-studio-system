import "server-only";

import { and, asc, eq, gt, isNull, sql } from "drizzle-orm";
import { z } from "zod";

import { ActionError } from "@/lib/actions";

import { getDb, type DbTransaction } from "@/db";
import { bookingLinks, customers, messengerContacts } from "@/db/schemas";
import { timestampSchema, uuidSchema } from "@/schemas";
import { insertAuditLogRepo } from "../audit-log/audit-log.repository";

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
} & (
    | { customerId: string; messengerContactId?: never }
    | { messengerContactId: string; customerId?: never }
);

/**
 * Stores a new link. Earlier open links of the same owner keep working until
 * they expire or one of them is used: a customer who sends "Book Now" twice
 * may open either message, and Botcake can deliver the previous link.
 * `markBookingLinkUsedRepo` closes the rest once one of them books.
 *
 * A customer link that staff create also writes an audit entry in the same
 * transaction. The entry never holds the token or its hash.
 */
export async function insertBookingLinkRepo(
    input: InsertBookingLinkRepoInput,
): Promise<void> {
    const { tokenHash, expiresAt, createdByStaffId } = input;
    const db = getDb();

    if (input.customerId !== undefined) {
        const [customer] = await db
            .select({ id: customers.id })
            .from(customers)
            .where(eq(customers.id, input.customerId))
            .limit(1);
        if (!customer) {
            throw new ActionError("NOT_FOUND", "Customer not found.");
        }

        const values = {
            customerId: input.customerId,
            tokenHash,
            expiresAt,
            createdByStaffId,
        };
        if (createdByStaffId === null) {
            await db.insert(bookingLinks).values(values);
            return;
        }

        await db.transaction(async (tx) => {
            const [link] = await tx
                .insert(bookingLinks)
                .values(values)
                .returning({ id: bookingLinks.id });
            await insertAuditLogRepo(
                {
                    staffId: createdByStaffId,
                    action: "create",
                    tableName: "booking_links",
                    recordId: link.id,
                    oldValues: null,
                    newValues: {
                        customerId: values.customerId,
                        expiresAt: expiresAt.toISOString(),
                    },
                },
                tx,
            );
        });
        return;
    }

    const [contact] = await db
        .select({ id: messengerContacts.id })
        .from(messengerContacts)
        .where(eq(messengerContacts.id, input.messengerContactId))
        .limit(1);
    if (!contact) {
        throw new ActionError("NOT_FOUND", "Messenger contact not found.");
    }

    await db.insert(bookingLinks).values({
        messengerContactId: input.messengerContactId,
        tokenHash,
        expiresAt,
        createdByStaffId,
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
 * Marks a link used and revokes the owner's other open links, so one set of
 * links makes one booking. Returns false when it was already used, was revoked,
 * or has expired, so two requests racing on one link, or on two links of one
 * owner, cannot both book. Call it inside the transaction that creates the
 * reservation.
 */
export async function markBookingLinkUsedRepo(
    linkId: string,
    now: Date,
    db: Pick<DbTransaction, "select" | "update">,
): Promise<boolean> {
    const [link] = await db
        .select({
            customerId: bookingLinks.customerId,
            messengerContactId: bookingLinks.messengerContactId,
        })
        .from(bookingLinks)
        .where(eq(bookingLinks.id, linkId))
        .limit(1);
    if (!link) {
        return false;
    }

    let ownedByLinkOwner;
    if (link.customerId !== null) {
        ownedByLinkOwner = eq(bookingLinks.customerId, link.customerId);
    } else if (link.messengerContactId !== null) {
        ownedByLinkOwner = eq(
            bookingLinks.messengerContactId,
            link.messengerContactId,
        );
    } else {
        return false;
    }
    const openLinks = and(
        ownedByLinkOwner,
        isNull(bookingLinks.usedAt),
        isNull(bookingLinks.revokedAt),
    );

    // Lock the owner's open links in a fixed order, so two bookings from two
    // links of one owner run one after the other instead of deadlocking.
    await db
        .select({ id: bookingLinks.id })
        .from(bookingLinks)
        .where(openLinks)
        .orderBy(asc(bookingLinks.id))
        .for("update");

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
    if (rows.length !== 1) {
        return false;
    }

    await db.update(bookingLinks).set({ revokedAt: now }).where(openLinks);
    return true;
}
