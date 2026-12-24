import "server-only";

import { getAppUrl } from "@/lib/integrations/contracts";
import { BotcakeBookingLinkRequestDTO } from "@/schemas";

import { issueBookingLink } from "../booking-links/booking-links.service";
import { upsertMessengerContactRepo } from "./messenger.repository";
import { hasUnfilledPlaceholder } from "./messenger.rules";

export type MessengerBookingLink = {
    bookingUrl: string;
    expiresAt: Date;
};

/**
 * Handles a Book Now request from Botcake: records the Messenger contact and
 * issues a fresh personal portal link for them. A contact with a linked
 * customer gets a customer link; a first-time contact gets a contact link and
 * becomes a customer when the booking is confirmed.
 */
export async function issueMessengerBookingLink(
    input: unknown,
    now: Date = new Date(),
): Promise<MessengerBookingLink> {
    const parsed = BotcakeBookingLinkRequestDTO.parse(input);

    let displayName: string | null = null;
    if (parsed.displayName && !hasUnfilledPlaceholder(parsed.displayName)) {
        displayName = parsed.displayName;
    }

    const contact = await upsertMessengerContactRepo({
        psid: parsed.psid,
        displayName,
        now,
    });

    let token: string;
    let expiresAt: Date;
    if (contact.customerId) {
        const issued = await issueBookingLink(
            { customerId: contact.customerId },
            null,
            now,
        );
        token = issued.token;
        expiresAt = issued.expiresAt;
    } else {
        const issued = await issueBookingLink(
            { messengerContactId: contact.id },
            null,
            now,
        );
        token = issued.token;
        expiresAt = issued.expiresAt;
    }

    const appUrl = getAppUrl();
    return {
        bookingUrl: `${appUrl}/portal?token=${encodeURIComponent(token)}`,
        expiresAt,
    };
}
