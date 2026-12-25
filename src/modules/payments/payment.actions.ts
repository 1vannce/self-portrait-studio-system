"use server";

import {
    handleActionError,
    validationFailure,
    type ActionResult,
} from "@/lib/actions";
import { requireActiveStaff, requireAdmin } from "@/lib/auth";
import {
    RecordPaymentDTO,
    ReversePaymentDTO,
    type ReservationReadDTO,
} from "@/schemas";

import { recordPayment, reversePayment } from "./payment.service";

export async function recordPaymentAction(
    input: RecordPaymentDTO,
): Promise<ActionResult<ReservationReadDTO>> {
    try {
        const actor = await requireActiveStaff();
        const parsed = RecordPaymentDTO.safeParse(input);
        if (!parsed.success) {
            return validationFailure(parsed.error);
        }
        const updated = await recordPayment(parsed.data, { actorId: actor.id });
        return { success: true, data: updated };
    } catch (error) {
        return handleActionError(error, {
            fallbackMessage: "Unable to record the payment. Please try again.",
        });
    }
}

/** Admins only, until OH MEDIA confirms who may correct a payment. */
export async function reversePaymentAction(
    input: ReversePaymentDTO,
): Promise<ActionResult<ReservationReadDTO>> {
    try {
        const actor = await requireAdmin();
        const parsed = ReversePaymentDTO.safeParse(input);
        if (!parsed.success) {
            return validationFailure(parsed.error);
        }
        const updated = await reversePayment(parsed.data, { actorId: actor.id });
        return { success: true, data: updated };
    } catch (error) {
        return handleActionError(error, {
            fallbackMessage: "Unable to reverse the payment. Please try again.",
            conflict: {
                message:
                    "This payment is already reversed. Reload the page to see it.",
            },
        });
    }
}
