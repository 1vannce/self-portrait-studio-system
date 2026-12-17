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

/**
 * Creates a personal booking link for a customer. The returned token is the
 * only time the raw value exists; only its hash is stored.
 *
 * This does no authorization. The caller must be a server action or route that
 * has already checked the signed-in staff member and passes that member's id
 * from the session, never an id taken from the request.
 */
export async function issueBookingLink(
    customerId: string,
    createdByStaffId: string | null,
    now: Date = new Date(),
): Promise<{ token: string; expiresAt: Date }> {
    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(now.getTime() + BOOKING_LINK_TTL_HOURS * HOUR_MS);

    await insertBookingLinkRepo({
        customerId: uuidSchema.parse(customerId),
        tokenHash: hashToken(token),
        expiresAt,
        createdByStaffId:
            createdByStaffId === null ? null : uuidSchema.parse(createdByStaffId),
        now,
    });

    return { token, expiresAt };
}

/**
 * The customer a token belongs to, or null when the token is malformed,
 * unknown, expired, revoked, or already used. Callers must not say which, must
 * rate limit repeated misses, and must never log the raw token.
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
