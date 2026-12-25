// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ markClosingNoShows: vi.fn() }));

vi.mock("@/modules/reservations/no-show.service", () => ({
    markClosingNoShows: mocks.markClosingNoShows,
}));

import { POST } from "@/app/api/cron/no-shows/route";
import { isPublicPath } from "@/lib/public-paths";
import vercelConfig from "../../../vercel.json";

const secret = "test-cron-secret";

function run(authorization?: string): Promise<Response> {
    const headers = new Headers();
    if (authorization !== undefined) {
        headers.set("authorization", authorization);
    }
    return POST(
        new Request("https://studio.example/api/cron/no-shows", {
            method: "POST",
            headers,
        }),
    );
}

describe("POST /api/cron/no-shows", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.stubEnv("CRON_SECRET", secret);
        vi.spyOn(console, "error").mockImplementation(() => {});
        mocks.markClosingNoShows.mockResolvedValue({
            marked: 2,
            skipped: 1,
            failed: 0,
        });
    });

    afterEach(() => {
        vi.unstubAllEnvs();
        vi.restoreAllMocks();
    });

    it.each(["", "short-secret"])(
        "changes nothing while CRON_SECRET is %j",
        async (value) => {
            vi.stubEnv("CRON_SECRET", value);
            const response = await run(`Bearer ${value}`);
            expect(response.status).toBe(503);
            expect(mocks.markClosingNoShows).not.toHaveBeenCalled();
        },
    );

    it.each([undefined, "Bearer wrong", secret])(
        "refuses the authorization header %j",
        async (authorization) => {
            const response = await run(authorization);
            expect(response.status).toBe(401);
            expect(mocks.markClosingNoShows).not.toHaveBeenCalled();
        },
    );

    it("runs the job and returns only counts", async () => {
        const response = await run(`Bearer ${secret}`);
        expect(response.status).toBe(200);
        expect(response.headers.get("cache-control")).toBe("no-store");
        expect(await response.json()).toEqual({
            marked: 2,
            skipped: 1,
            failed: 0,
        });
    });

    it("reports a failed run when a reservation could not be saved", async () => {
        mocks.markClosingNoShows.mockResolvedValue({
            marked: 1,
            skipped: 0,
            failed: 1,
        });
        expect((await run(`Bearer ${secret}`)).status).toBe(500);
    });

    it("hides an unexpected error", async () => {
        mocks.markClosingNoShows.mockRejectedValue(new Error("db password"));
        const response = await run(`Bearer ${secret}`);
        expect(response.status).toBe(500);
        expect(await response.text()).not.toContain("db password");
    });

    it("is scheduled after closing, on a path the login redirect lets through", () => {
        const schedule = vercelConfig.schedules["closing-no-shows"];
        expect(schedule).toEqual({
            schedule: "0 21 * * *",
            timezone: "Asia/Manila",
            path: "/api/cron/no-shows",
            requestMethod: "POST",
        });
        expect(isPublicPath(schedule.path)).toBe(true);
    });
});
