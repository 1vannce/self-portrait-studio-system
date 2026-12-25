import { z } from "zod";

const PLACEHOLDER = /\{\{[^{}]*\}\}/;

/**
 * Botcake sends its field code as plain text, such as "{{user_full_name}}",
 * when it has no value to fill in. Text that still holds a code is not a real
 * value.
 */
export function hasUnfilledPlaceholder(value: string): boolean {
    return PLACEHOLDER.test(value);
}

// Payload Botcake's "Book Now" flow sends to our booking-link endpoint.
// PSIDs are page-scoped Facebook ids (digits or a platform prefix).
export const BotcakeBookingLinkRequestDTO = z.strictObject(
    {
        psid: z
            .string({ error: "A Messenger PSID is required." })
            .trim()
            .min(1, { error: "A Messenger PSID is required." })
            .max(128, { error: "The Messenger PSID is too long." })
            // Everyone sent with the same code would share one contact.
            .refine((value) => !hasUnfilledPlaceholder(value), {
                error: "The Messenger PSID was not filled in.",
            }),
        displayName: z
            .string({ error: "The display name must be text." })
            .trim()
            .max(150, { error: "The display name must be 150 characters or fewer." })
            .optional(),
    },
    { error: "Provide only the Messenger PSID and display name." },
);

export type BotcakeBookingLinkRequestDTO = z.infer<
    typeof BotcakeBookingLinkRequestDTO
>;
