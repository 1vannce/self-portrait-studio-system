import "server-only";

import { eq } from "drizzle-orm";

import { getDb } from "@/db";
import {
    customers,
    messengerContacts,
    reservationAddons,
    reservations,
} from "@/db/schemas";
import { insertAuditLogRepo } from "../audit-log/audit-log.repository";
import { markBookingLinkUsedRepo } from "../booking-links/booking-links.repository";

export type BookingReservationPlan = {
    code: string;
    packageId: string;
    scheduledAt: Date;
    pax: number;
    pets: number;
    occasion: string | null;
    backdrop: string;
    packagePrice: string;
    sessionMin: number;
    overtimeIntervalMin: number;
    overtimeRate: string;
};

/**
 * A booking either attaches to the customer the link belongs to, or creates a
 * customer for an unbooked Messenger contact and links the contact to it.
 */
export type BookingCustomerPlan =
    | {
          type: "existing";
          customerId: string;
          email: string;
      }
    | {
          type: "new";
          fullName: string;
          email: string;
          messengerContactId: string;
      };

export type BookingPlan = {
    linkId: string;
    customer: BookingCustomerPlan;
    now: Date;
    /** One reservation, or two back to back when the customer extends. */
    reservations: BookingReservationPlan[];
    /** Attached to the first reservation. Prices are copied from the add-on. */
    addons: { addonId: string; quantity: number; unitPrice: string }[];
};

/** Why the booking was refused inside the transaction. */
export class BookingLinkUsedError extends Error {}

/**
 * Creates the reservation(s), their add-ons, and the audit logs, and marks the
 * booking link used, all in one transaction. A conflicting time slot fails the
 * insert through `reservations_no_overlapping_holds` and rolls everything
 * back, so the link stays usable.
 */
export async function createBookingRepo(
    plan: BookingPlan,
): Promise<{ id: string; code: string }[]> {
    const db = getDb();

    return db.transaction(async (tx) => {
        const used = await markBookingLinkUsedRepo(plan.linkId, plan.now, tx);
        if (!used) {
            throw new BookingLinkUsedError();
        }

        let customerId: string;
        if (plan.customer.type === "existing") {
            customerId = plan.customer.customerId;
            const [customer] = await tx
                .select({ email: customers.email })
                .from(customers)
                .where(eq(customers.id, customerId))
                .limit(1);
            if (customer && customer.email !== plan.customer.email) {
                await tx
                    .update(customers)
                    .set({ email: plan.customer.email, updatedAt: plan.now })
                    .where(eq(customers.id, customerId));
                await insertAuditLogRepo(
                    {
                        staffId: null,
                        action: "update",
                        tableName: "customers",
                        recordId: customerId,
                        // Contact details are not written to the audit log.
                        oldValues: null,
                        newValues: { changedFields: ["email"] },
                    },
                    tx,
                );
            }
        } else {
            const [createdCustomer] = await tx
                .insert(customers)
                .values({
                    fullName: plan.customer.fullName,
                    email: plan.customer.email,
                })
                .returning({ id: customers.id });
            if (!createdCustomer) {
                throw new Error("Could not create the customer for the booking.");
            }
            customerId = createdCustomer.id;

            await tx
                .update(messengerContacts)
                .set({ customerId, updatedAt: plan.now })
                .where(eq(messengerContacts.id, plan.customer.messengerContactId));

            await insertAuditLogRepo(
                {
                    staffId: null,
                    action: "create",
                    tableName: "customers",
                    recordId: customerId,
                    oldValues: null,
                    // Contact details are not written to the audit log.
                    newValues: { source: "messenger_booking" },
                },
                tx,
            );
        }

        const created: { id: string; code: string }[] = [];
        for (const reservation of plan.reservations) {
            const [row] = await tx
                .insert(reservations)
                .values({ ...reservation, customerId })
                .returning({ id: reservations.id, code: reservations.code });

            await insertAuditLogRepo(
                {
                    staffId: null,
                    action: "create",
                    tableName: "reservations",
                    recordId: row.id,
                    oldValues: null,
                    newValues: {
                        code: row.code,
                        customerId,
                        packageId: reservation.packageId,
                        scheduledAt: reservation.scheduledAt.toISOString(),
                        source: "booking_link",
                    },
                },
                tx,
            );
            created.push(row);
        }

        if (plan.addons.length > 0) {
            await tx.insert(reservationAddons).values(
                plan.addons.map((addon) => ({
                    ...addon,
                    reservationId: created[0].id,
                })),
            );
        }

        return created;
    });
}
