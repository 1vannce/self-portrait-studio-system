import "server-only";

import { ActionError } from "@/lib/actions";
import {
    RecordPaymentDTO,
    ReversePaymentDTO,
    type ReservationReadDTO,
} from "@/schemas";

import { formatCents, toCents } from "../booking/booking.rules";
import { getReservationById } from "../reservations/reservation.service";
import {
    insertPaymentRepo,
    insertPaymentReversalRepo,
    type ReservationBill,
} from "./payment.repository";

/** Total minus payments, in whole centavos. Never stored, always worked out. */
export function balanceCentsOf(
    bill: Omit<ReservationBill, "status" | "payments"> & {
        payments: { amount: string }[];
    },
): number {
    let balance = toCents(bill.packagePrice) + toCents(bill.overtimeCharge);
    for (const addon of bill.addons) {
        balance += toCents(addon.unitPrice) * addon.quantity;
    }
    for (const payment of bill.payments) {
        balance -= toCents(payment.amount);
    }
    return balance;
}

/**
 * Records a cash or QRPh payment on a completed reservation, up to its
 * balance, and returns the updated reservation.
 */
export async function recordPayment(
    input: RecordPaymentDTO,
    actor: { actorId: string },
    now: Date = new Date(),
): Promise<ReservationReadDTO> {
    const data = RecordPaymentDTO.parse(input);

    const found = await insertPaymentRepo(
        data,
        (bill) => {
            if (bill.status !== "completed") {
                throw new ActionError(
                    "CONFLICT",
                    "Complete the session before recording a payment.",
                );
            }
            // One transfer may cover both reservations of an extension, so a
            // reference number is only refused twice on the same reservation.
            const repeatsReference = bill.payments.some(
                (payment) =>
                    payment.referenceNo !== null &&
                    payment.referenceNo === data.referenceNo,
            );
            if (repeatsReference) {
                throw new ActionError(
                    "CONFLICT",
                    "This reservation already has a payment with that reference number.",
                );
            }
            const balance = balanceCentsOf(bill);
            if (balance <= 0) {
                throw new ActionError(
                    "CONFLICT",
                    "This reservation is already paid in full.",
                );
            }
            // Stops a retry after a lost connection from saving a second payment.
            if (toCents(data.expectedBalance) !== balance) {
                throw new ActionError(
                    "CONFLICT",
                    `The balance is now ₱${formatCents(balance)}. Your payment may already be saved, so reload the page and check before trying again.`,
                );
            }
            if (toCents(data.amount) > balance) {
                throw new ActionError(
                    "CONFLICT",
                    `The balance is only ₱${formatCents(balance)}.`,
                );
            }
        },
        { actorId: actor.actorId, now },
    );

    let reservation: ReservationReadDTO | null = null;
    if (found) {
        reservation = await getReservationById(data.reservationId);
    }
    if (!reservation) {
        throw new ActionError("NOT_FOUND", "Reservation not found.");
    }
    return reservation;
}

/**
 * Reverses a payment recorded by mistake, for its full amount, and returns the
 * updated reservation. It fixes the record only: it moves no money. The right
 * payment, if there is one, is then recorded as a new payment.
 */
export async function reversePayment(
    input: ReversePaymentDTO,
    actor: { actorId: string },
    now: Date = new Date(),
): Promise<ReservationReadDTO> {
    const data = ReversePaymentDTO.parse(input);

    const reservationId = await insertPaymentReversalRepo(
        data,
        (payment) => {
            if (payment.isReversed) {
                throw new ActionError(
                    "CONFLICT",
                    "This payment is already reversed. Reload the page to see it.",
                );
            }
        },
        { actorId: actor.actorId, now },
    );
    if (reservationId === null) {
        throw new ActionError("NOT_FOUND", "Payment not found.");
    }

    const reservation = await getReservationById(reservationId);
    if (!reservation) {
        throw new ActionError("NOT_FOUND", "Reservation not found.");
    }
    return reservation;
}
