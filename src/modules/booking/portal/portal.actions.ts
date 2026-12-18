"use server";

import {
    ActionError,
    failure,
    handleActionError,
    validationFailure,
    type ActionResult,
} from "@/lib/actions";
import { createRateLimiter, getClientIp } from "@/lib/rate-limit";
import { CreateBookingDTO } from "@/schemas";

import { createBooking } from "../booking.service";

/**
 * The public booking submit for /portal. Anyone can call it, so it is rate
 * limited per IP address, and the booking service decides the customer,
 * prices, and time slot from the token and the database. Never log the input:
 * it holds the raw token and the customer's email.
 */
export type PortalBookingResult = {
    codes: string[];
    /** Total due at the studio before overtime, in pesos with two decimals ("1190.00"). */
    total: string;
};

const SUBMIT_LIMIT = 10;
const SUBMIT_WINDOW_MS = 10 * 60 * 1000;

const submitLimiter = createRateLimiter({
    limit: SUBMIT_LIMIT,
    windowMs: SUBMIT_WINDOW_MS,
});

export async function submitPortalBookingAction(
    input: CreateBookingDTO,
): Promise<ActionResult<PortalBookingResult>> {
    try {
        const ip = await getClientIp();
        if (!submitLimiter.hit(ip)) {
            return failure(
                "FORBIDDEN",
                "Too many attempts. Please wait a few minutes and try again.",
            );
        }

        const parsed = CreateBookingDTO.safeParse(input);
        if (!parsed.success) {
            return validationFailure(
                parsed.error,
                "Check your booking details.",
            );
        }

        const confirmation = await createBooking(parsed.data);
        return {
            success: true,
            data: { codes: confirmation.codes, total: confirmation.total },
        };
    } catch (error) {
        if (!(error instanceof ActionError)) {
            // Only the error type: the input holds the token and the customer's email.
            let name = "unknown";
            if (error instanceof Error) {
                name = error.name;
            }
            console.error("Portal booking failed", name);
        }
        return handleActionError(error, {
            fallbackMessage:
                "We couldn’t complete your booking. Please try again.",
        });
    }
}
