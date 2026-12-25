"use server";

import {
    handleActionError,
    validationFailure,
    type ActionResult,
} from "@/lib/actions";
import { requireActiveStaff } from "@/lib/auth";
import { getAppUrl } from "@/lib/integrations/contracts";
import { uuidSchema } from "@/schemas";

import { issueBookingLink } from "./booking-links.service";

export type CustomerBookingLink = {
    bookingUrl: string;
    expiresAt: Date;
};

/**
 * Creates a booking link for an existing customer, for staff to copy and send.
 * The URL holds the raw token, so it is returned once and never logged.
 */
export async function createCustomerBookingLinkAction(
    customerId: string,
): Promise<ActionResult<CustomerBookingLink>> {
    try {
        const actor = await requireActiveStaff();

        const parsedId = uuidSchema.safeParse(customerId);
        if (!parsedId.success) {
            return validationFailure(parsedId.error);
        }

        // Read first, so a missing APP_URL does not store a link nobody gets.
        const appUrl = getAppUrl();
        const { token, expiresAt } = await issueBookingLink(
            { customerId: parsedId.data },
            actor.id,
        );

        return {
            success: true,
            data: {
                bookingUrl: `${appUrl}/portal?token=${encodeURIComponent(token)}`,
                expiresAt,
            },
        };
    } catch (error) {
        return handleActionError(error, {
            fallbackMessage:
                "Unable to create the booking link. Please try again.",
        });
    }
}
