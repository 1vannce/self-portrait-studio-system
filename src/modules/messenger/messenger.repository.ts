import "server-only";

import { sql } from "drizzle-orm";
import { z } from "zod";

import { getDb } from "@/db";
import { messengerContacts } from "@/db/schemas";
import { uuidSchema } from "@/schemas";

const contactRowSchema = z.object({
    id: uuidSchema,
    psid: z.string(),
    displayName: z.string().nullable(),
    customerId: uuidSchema.nullable(),
});

export type MessengerContact = z.infer<typeof contactRowSchema>;

/**
 * Records the Messenger user and refreshes their display name when Botcake
 * sends one. The PSID is the page-scoped identity, so the same user reuses one
 * contact row across every "Book Now" message.
 */
export async function upsertMessengerContactRepo(input: {
    psid: string;
    displayName: string | null;
    now: Date;
}): Promise<MessengerContact> {
    const db = getDb();
    const [row] = await db
        .insert(messengerContacts)
        .values({
            psid: input.psid,
            displayName: input.displayName,
            createdAt: input.now,
            updatedAt: input.now,
        })
        .onConflictDoUpdate({
            target: messengerContacts.psid,
            set: {
                displayName: sql`coalesce(excluded.display_name, ${messengerContacts.displayName})`,
                updatedAt: input.now,
            },
        })
        .returning({
            id: messengerContacts.id,
            psid: messengerContacts.psid,
            displayName: messengerContacts.displayName,
            customerId: messengerContacts.customerId,
        });

    if (!row) {
        throw new Error("Could not save the Messenger contact.");
    }

    return contactRowSchema.parse(row);
}
