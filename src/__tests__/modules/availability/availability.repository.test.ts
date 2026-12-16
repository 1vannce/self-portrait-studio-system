import { beforeEach, describe, expect, it, vi } from "vitest";

const dbMocks = vi.hoisted(() => ({ select: vi.fn() }));

vi.mock("@/db", () => ({
    getDb: () => ({ select: dbMocks.select }),
}));

import {
    getBlockedDatesRepo,
    getHeldStartsRepo,
} from "@/modules/availability/availability.repository";

function selectBuilder(result: unknown[]) {
    const builder: Record<string, unknown> = {};
    for (const method of ["from", "where", "orderBy"]) {
        builder[method] = vi.fn(() => builder);
    }
    builder.then = (
        resolve: (value: unknown[]) => unknown,
        reject: (reason: unknown) => unknown,
    ) => Promise.resolve(result).then(resolve, reject);
    return builder;
}

describe("Availability repository", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("returns blocked dates as studio date strings", async () => {
        const builder = selectBuilder([
            { date: "2026-12-25" },
            { date: "2026-12-30" },
        ]);
        dbMocks.select.mockReturnValue(builder);

        await expect(
            getBlockedDatesRepo("2026-12-01", "2026-12-31"),
        ).resolves.toEqual(["2026-12-25", "2026-12-30"]);
        expect(builder.where).toHaveBeenCalledOnce();
        expect(builder.orderBy).toHaveBeenCalledOnce();
    });

    it("returns held reservation start instants", async () => {
        const start = new Date("2026-12-18T01:00:00Z");
        dbMocks.select.mockReturnValue(selectBuilder([{ scheduledAt: start }]));

        await expect(
            getHeldStartsRepo(
                new Date("2026-12-17T16:00:00Z"),
                new Date("2026-12-18T16:00:00Z"),
            ),
        ).resolves.toEqual([start]);
    });

    it("rejects a malformed row from the database", async () => {
        dbMocks.select.mockReturnValue(selectBuilder([{ date: "25/12/2026" }]));

        await expect(
            getBlockedDatesRepo("2026-12-01", "2026-12-31"),
        ).rejects.toThrow();
    });
});
