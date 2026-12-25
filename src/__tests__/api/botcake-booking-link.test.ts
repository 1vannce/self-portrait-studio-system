// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    issueMessengerBookingLink: vi.fn(),
    ip: { value: "203.0.113.1" },
}));

vi.mock("@/modules/messenger/messenger.service", () => ({
    issueMessengerBookingLink: mocks.issueMessengerBookingLink,
}));
vi.mock("next/headers", () => ({
    headers: async () => ({
        get: (name: string) => {
            if (name === "x-forwarded-for") {
                return mocks.ip.value;
            }
            return null;
        },
    }),
}));

import { POST } from "@/app/api/integrations/botcake/booking-link/route";

const secret = "test-botcake-secret";
let counter = 0;

function freshIdentity() {
    counter += 1;
    mocks.ip.value = `198.51.100.${counter}`;
    return `psid-${counter}`;
}

function request(
    body: unknown,
    options: { secret?: string | null; raw?: string } = {},
): Request {
    const headers = new Headers({ "content-type": "application/json" });
    let provided: string | null = secret;
    if ("secret" in options) {
        provided = options.secret ?? null;
    }
    if (provided !== null) {
        headers.set("x-automation-secret", provided);
    }
    return new Request(
        "https://studio.example/api/integrations/botcake/booking-link",
        {
            method: "POST",
            headers,
            body: options.raw ?? JSON.stringify(body),
        },
    );
}

describe("POST /api/integrations/botcake/booking-link", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        process.env.BOTCAKE_AUTOMATION_SECRET = secret;
        process.env.APP_URL = "https://studio.example";
        mocks.issueMessengerBookingLink.mockResolvedValue({
            bookingUrl: "https://studio.example/portal?token=abc",
            expiresAt: new Date("2026-12-19T04:00:00.000Z"),
        });
    });

    it("rejects a missing or wrong automation secret", async () => {
        const psid = freshIdentity();
        const missing = await POST(request({ psid }, { secret: null }));
        const wrong = await POST(request({ psid }, { secret: "wrong" }));

        expect(missing.status).toBe(401);
        expect(wrong.status).toBe(401);
        expect(mocks.issueMessengerBookingLink).not.toHaveBeenCalled();
    });

    it("returns a fresh portal URL and expiry for a valid request", async () => {
        const psid = freshIdentity();
        const response = await POST(
            request({ psid, displayName: "  Ana Reyes  " }),
        );

        expect(response.status).toBe(200);
        expect(response.headers.get("cache-control")).toBe("no-store");
        expect(await response.json()).toEqual({
            bookingUrl: "https://studio.example/portal?token=abc",
            expiresAt: "2026-12-19T04:00:00.000Z",
        });
        expect(mocks.issueMessengerBookingLink).toHaveBeenCalledWith({
            psid,
            displayName: "Ana Reyes",
        });
    });

    it("rejects invalid JSON and unexpected fields", async () => {
        const psid = freshIdentity();
        const badJson = await POST(
            request({}, { raw: "not-json" }),
        );
        const extraField = await POST(
            request({ psid, pageId: "not-allowed" }),
        );
        const missingPsid = await POST(request({ displayName: "Ana" }));

        expect(badJson.status).toBe(400);
        expect(extraField.status).toBe(400);
        expect(missingPsid.status).toBe(400);
        expect(mocks.issueMessengerBookingLink).not.toHaveBeenCalled();
    });

    it.each(["{{psid}}", " {{ messenger_user_id }} ", "fb-{{psid}}"])(
        "refuses the unfilled PSID %j without issuing a link",
        async (psid) => {
            freshIdentity();
            const logSpy = vi
                .spyOn(console, "error")
                .mockImplementation(() => {});

            const response = await POST(
                request({ psid, displayName: "Ana Reyes" }),
            );

            expect(response.status).toBe(400);
            expect(await response.json()).toEqual({
                error: "The Messenger PSID was not filled in.",
            });
            expect(mocks.issueMessengerBookingLink).not.toHaveBeenCalled();
            expect(logSpy.mock.calls).toEqual([
                [
                    "Botcake booking link refused",
                    "The Messenger PSID was not filled in.",
                ],
            ]);
            logSpy.mockRestore();
        },
    );

    it("limits repeated requests for the same Messenger user", async () => {
        const psid = freshIdentity();
        for (let attempt = 0; attempt < 5; attempt += 1) {
            const response = await POST(request({ psid }));
            expect(response.status).toBe(200);
        }

        const blocked = await POST(request({ psid }));

        expect(blocked.status).toBe(429);
        expect(mocks.issueMessengerBookingLink).toHaveBeenCalledTimes(5);
    });

    it("hides unexpected service errors without logging the request body", async () => {
        const psid = freshIdentity();
        mocks.issueMessengerBookingLink.mockRejectedValue(
            new Error("database unavailable"),
        );
        const logSpy = vi.spyOn(console, "error").mockImplementation(() => {});

        const response = await POST(request({ psid }));

        expect(response.status).toBe(500);
        expect(await response.json()).toEqual({
            error: "Could not create a booking link. Please try again.",
        });
        expect(JSON.stringify(logSpy.mock.calls)).not.toContain(psid);
        expect(JSON.stringify(logSpy.mock.calls)).not.toContain(secret);
        logSpy.mockRestore();
    });
});
