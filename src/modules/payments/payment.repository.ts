import "server-only";

import { eq } from "drizzle-orm";

import { getDb } from "@/db";
import { payments, reservationAddons } from "@/db/schemas";
import type { RecordPaymentDTO, ResponseReservationDTO } from "@/schemas";

import { insertAuditLogRepo } from "../audit-log/audit-log.repository";
import {
    lockReservationRepo,
    type StaffMutationContext,
} from "../reservations/reservation.repository";

/** The money already on a reservation, read while it is locked. */
export type ReservationBill = {
    status: ResponseReservationDTO["status"];
    packagePrice: string;
    overtimeCharge: string;
    addons: { quantity: number; unitPrice: string }[];
    payments: { amount: string; referenceNo: string | null }[];
};

/**
 * Records a payment. `check` gets the reservation's bill and throws to refuse.
 * The reservation stays locked until the payment is saved, so two payments at
 * the same moment cannot both pass a check on the same balance. Returns false
 * when the reservation does not exist.
 */
export async function insertPaymentRepo(
    input: RecordPaymentDTO,
    check: (bill: ReservationBill) => void,
    context: StaffMutationContext,
): Promise<boolean> {
    return getDb().transaction(async (tx) => {
        const reservation = await lockReservationRepo(tx, input.reservationId);
        if (!reservation) {
            return false;
        }

        const addons = await tx
            .select({
                quantity: reservationAddons.quantity,
                unitPrice: reservationAddons.unitPrice,
            })
            .from(reservationAddons)
            .where(eq(reservationAddons.reservationId, reservation.id));
        const recorded = await tx
            .select({
                amount: payments.amount,
                referenceNo: payments.referenceNo,
            })
            .from(payments)
            .where(eq(payments.reservationId, reservation.id));

        const referenceNo = input.referenceNo ?? null;
        check({
            status: reservation.status,
            packagePrice: reservation.packagePrice,
            overtimeCharge: reservation.overtimeCharge,
            addons,
            payments: recorded,
        });

        const [created] = await tx
            .insert(payments)
            .values({
                reservationId: reservation.id,
                staffId: context.actorId,
                method: input.method,
                amount: input.amount,
                referenceNo,
                paidAt: context.now,
            })
            .returning({ id: payments.id });

        await insertAuditLogRepo(
            {
                staffId: context.actorId,
                action: "create",
                tableName: "payments",
                recordId: created.id,
                oldValues: null,
                newValues: {
                    code: reservation.code,
                    method: input.method,
                    amount: input.amount,
                    referenceNo,
                },
            },
            tx,
        );
        return true;
    });
}
