import { beforeEach, describe, expect, it, vi } from "vitest";

const repo = vi.hoisted(() => ({
    listBlockedDatesRepo: vi.fn(),
    getConfirmedStartsRepo: vi.fn(),
    insertBlockedDateRepo: vi.fn(),
    deleteBlockedDateRepo: vi.fn(),
}));

vi.mock("@/modules/blocked-dates/blocked-dates.repository", () => repo);

import {
    blockDate,
    listUpcomingBlockedDates,
    unblockDate,
} from "@/modules/blocked-dates/blocked-dates.service";

const actor = { actorId: "550e8400-e29b-41d4-a716-446655440001" };
// 1:00 AM on Dec 26 in Manila, still Dec 25 in UTC.
const now = new Date("2026-12-25T17:00:00Z");
const row = {
    id: "550e8400-e29b-41d4-a716-446655440000",
    date: "2026-12-30",
    reason: "Rizal Day",
    createdAt: now,
    updatedAt: now,
};

describe("Blocked dates service", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("lists from the studio's today and counts reservations per studio date", async () => {
        repo.listBlockedDatesRepo.mockResolvedValue([
            row,
            { ...row, date: "2026-12-31", reason: "Year end" },
        ]);
        repo.getConfirmedStartsRepo.mockResolvedValue([
            new Date("2026-12-30T00:00:00Z"), // Dec 30, 8 AM
            new Date("2026-12-30T09:00:00Z"), // Dec 30, 5 PM
            new Date("2026-12-29T09:00:00Z"), // Dec 29, not blocked
        ]);

        const result = await listUpcomingBlockedDates(now);

        expect(repo.listBlockedDatesRepo).toHaveBeenCalledWith("2026-12-26");
        expect(repo.getConfirmedStartsRepo).toHaveBeenCalledWith(
            new Date("2026-12-25T16:00:00Z"),
        );
        expect(result.map((item) => item.confirmedReservations)).toEqual([
            2, 0,
        ]);
    });

    it("blocks today but refuses a past studio date", async () => {
        await blockDate({ date: "2026-12-26", reason: "Typhoon" }, actor, now);
        expect(repo.insertBlockedDateRepo).toHaveBeenCalledWith(
            { date: "2026-12-26", reason: "Typhoon" },
            actor,
        );

        await expect(
            blockDate({ date: "2026-12-25", reason: "Christmas" }, actor, now),
        ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
        expect(repo.insertBlockedDateRepo).toHaveBeenCalledTimes(1);
    });

    it("says when a date is already blocked", async () => {
        repo.insertBlockedDateRepo.mockRejectedValue({
            cause: { code: "23505" },
        });
        await expect(
            blockDate({ date: row.date, reason: row.reason }, actor, now),
        ).rejects.toMatchObject({
            code: "CONFLICT",
            message: "That date is already blocked.",
        });
    });

    it("unblocks upcoming dates only", async () => {
        repo.deleteBlockedDateRepo.mockImplementationOnce(
            async (_id, check) => {
                check(row);
                return row;
            },
        );
        await expect(unblockDate(row.id, actor, now)).resolves.toEqual(row);

        repo.deleteBlockedDateRepo.mockImplementationOnce(
            async (_id, check) => {
                check({ ...row, date: "2026-12-25" });
                return row;
            },
        );
        await expect(unblockDate(row.id, actor, now)).rejects.toMatchObject({
            code: "CONFLICT",
        });

        repo.deleteBlockedDateRepo.mockResolvedValueOnce(null);
        await expect(unblockDate(row.id, actor, now)).rejects.toMatchObject({
            code: "CONFLICT",
            message: "That date is no longer blocked.",
        });
    });
});
