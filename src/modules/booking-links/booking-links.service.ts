import "server-only";

import { createHash, randomBytes } from "node:crypto";

import { z } from "zod";

import { uuidSchema } from "@/schemas";

import {
    getOpenBookingLinkRepo,
    insertBookingLinkRepo,
    type OpenBookingLink,
} from "./booking-links.repository";

export type { OpenBookingLink };

export const BOOKING_LINK_TTL_HOURS = 24;

const HOUR_MS = 60 * 60 * 1000;

// 32 random bytes as base64url is always 43 characters.
const tokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

function hashToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
}

export type BookingLinkTarget =
    | { customerId: string }
    | { messengerContactId: string };

/**
 * Creates a personal booking link for a customer or an unbooked Messenger
 * contact. The returned token is the only time the raw value exists; only its
 * hash is stored.
 *
 * This does no authorization. The caller must be a server action or route that
 * has already checked the signed-in staff member or the provider secret, and
 * passes that actor's id, never an id taken from untrusted input.
 */
export async function issueBookingLink(
    target: BookingLinkTarget,
    createdByStaffId: string | null,
    now: Date = new Date(),
): Promise<{ token: string; expiresAt: Date }> {
    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(now.getTime() + BOOKING_LINK_TTL_HOURS * HOUR_MS);
    const tokenHash = hashToken(token);
    const staffId =
        createdByStaffId === null ? null : uuidSchema.parse(createdByStaffId);

    if ("customerId" in target) {
        await insertBookingLinkRepo({
            customerId: uuidSchema.parse(target.customerId),
            tokenHash,
            expiresAt,
            createdByStaffId: staffId,
            now,
        });
    } else {
        await insertBookingLinkRepo({
            messengerContactId: uuidSchema.parse(target.messengerContactId),
            tokenHash,
            expiresAt,
            createdByStaffId: staffId,
            now,
        });
    }

    return { token, expiresAt };
}

/**
 * The link for a token, or null when the token is malformed, unknown, expired,
 * revoked, or already used. Callers must not say which, must rate limit
 * repeated misses, and must never log the raw token.
 */
export async function resolveBookingLink(
    token: string,
    now: Date = new Date(),
): Promise<OpenBookingLink | null> {
    const parsed = tokenSchema.safeParse(token);
    if (!parsed.success) {
        return null;
    }
    return getOpenBookingLinkRepo(hashToken(parsed.data), now);
}
