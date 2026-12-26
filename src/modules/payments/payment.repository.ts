import "server-only";

import { and, eq, isNull } from "drizzle-orm";

import { getDb } from "@/db";
import { paymentReversals, payments, reservationAddons } from "@/db/schemas";
import type {
    RecordPaymentDTO,
    ResponseReservationDTO,
    ReversePaymentDTO,
} from "@/schemas";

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
    /** Payments that count. Reversed ones are left out. */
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
            .leftJoin(
                paymentReversals,
                eq(paymentReversals.paymentId, payments.id),
            )
            .where(
                and(
                    eq(payments.reservationId, reservation.id),
                    isNull(paymentReversals.id),
                ),
            );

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

/**
 * Marks a payment as recorded by mistake. The payment row stays as it is, and
 * `check` throws to refuse. The reservation stays locked until the reversal is
 * saved, so a payment and a reversal cannot both use an old balance. Returns
 * the reservation's ID, or null when the payment does not exist.
 */
export async function insertPaymentReversalRepo(
    input: ReversePaymentDTO,
    check: (payment: { isReversed: boolean }) => void,
    context: StaffMutationContext,
): Promise<string | null> {
    return getDb().transaction(async (tx) => {
        const [payment] = await tx
            .select()
            .from(payments)
            .where(eq(payments.id, input.paymentId));
        if (!payment) {
            return null;
        }
        const reservation = await lockReservationRepo(
            tx,
            payment.reservationId,
        );
        if (!reservation) {
            return null;
        }

        const earlier = await tx
            .select({ id: paymentReversals.id })
            .from(paymentReversals)
            .where(eq(paymentReversals.paymentId, payment.id));
        check({ isReversed: earlier.length > 0 });

        const [created] = await tx
            .insert(paymentReversals)
            .values({
                paymentId: payment.id,
                staffId: context.actorId,
                reason: input.reason,
                reversedAt: context.now,
            })
            .returning({ id: paymentReversals.id });

        await insertAuditLogRepo(
            {
                staffId: context.actorId,
                action: "create",
                tableName: "payment_reversals",
                recordId: created.id,
                oldValues: null,
                newValues: {
                    code: reservation.code,
                    paymentId: payment.id,
                    method: payment.method,
                    amount: payment.amount,
                    referenceNo: payment.referenceNo,
                    reason: input.reason,
                },
            },
            tx,
        );
        return reservation.id;
    });
}
