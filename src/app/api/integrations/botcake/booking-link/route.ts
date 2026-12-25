import { createHash, timingSafeEqual } from "node:crypto";

import { getBotcakeAutomationSecret } from "@/lib/integrations/contracts";
import { createRateLimiter, getClientIp } from "@/lib/rate-limit";
import { BotcakeBookingLinkRequestDTO } from "@/schemas";

import { issueMessengerBookingLink } from "@/modules/messenger/messenger.service";

const PSID_LIMIT = 5;
const IP_LIMIT = 60;
const WINDOW_MS = 10 * 60 * 1000;

const psidLimiter = createRateLimiter({
    limit: PSID_LIMIT,
    windowMs: WINDOW_MS,
});
const ipLimiter = createRateLimiter({
    limit: IP_LIMIT,
    windowMs: WINDOW_MS,
});

function jsonResponse(
    body: Record<string, unknown>,
    status: number,
): Response {
    return Response.json(body, {
        status,
        headers: { "Cache-Control": "no-store" },
    });
}

function secretMatches(expected: string, provided: string | null): boolean {
    if (!provided) {
        return false;
    }

    // Hash both values so the comparison is fixed-length and timing-safe.
    const expectedHash = createHash("sha256").update(expected).digest();
    const providedHash = createHash("sha256").update(provided).digest();
    return timingSafeEqual(expectedHash, providedHash);
}

export async function POST(request: Request): Promise<Response> {
    let expectedSecret: string;
    try {
        expectedSecret = getBotcakeAutomationSecret();
    } catch {
        console.error("Botcake booking link route is not configured");
        return jsonResponse({ error: "Automation is not configured." }, 503);
    }

    if (!secretMatches(expectedSecret, request.headers.get("x-automation-secret"))) {
        return jsonResponse({ error: "Unauthorized." }, 401);
    }

    const ip = await getClientIp();
    if (!ipLimiter.hit(ip)) {
        return jsonResponse({ error: "Too many requests." }, 429);
    }

    let payload: unknown;
    try {
        payload = await request.json();
    } catch {
        return jsonResponse({ error: "Send a valid JSON body." }, 400);
    }

    const parsed = BotcakeBookingLinkRequestDTO.safeParse(payload);
    if (!parsed.success) {
        const message = parsed.error.issues[0]?.message ?? "Invalid request.";
        // Only our fixed message, never the PSID or name. A refused request
        // gets no link, so the log shows when the bot's fields break.
        console.error("Botcake booking link refused", message);
        return jsonResponse({ error: message }, 400);
    }

    if (!psidLimiter.hit(parsed.data.psid)) {
        return jsonResponse({ error: "Too many requests." }, 429);
    }

    try {
        const result = await issueMessengerBookingLink(parsed.data);
        return jsonResponse(
            {
                bookingUrl: result.bookingUrl,
                expiresAt: result.expiresAt.toISOString(),
            },
            200,
        );
    } catch (error) {
        let name = "unknown";
        if (error instanceof Error) {
            name = error.name;
        }
        console.error("Botcake booking link failed", name);
        return jsonResponse(
            { error: "Could not create a booking link. Please try again." },
            500,
        );
    }
}
