"use server";

import {
    handleActionError,
    validationFailure,
    type ActionResult,
} from "@/lib/actions";
import { requireActiveStaff } from "@/lib/auth";
import { RecordPaymentDTO, type ReservationReadDTO } from "@/schemas";

import { recordPayment } from "./payment.service";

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
