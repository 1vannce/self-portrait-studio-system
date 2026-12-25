import { beforeEach, describe, expect, it, vi } from "vitest";

import { ActionError } from "@/lib/actions";

const authMocks = vi.hoisted(() => ({ requireAdmin: vi.fn() }));
const service = vi.hoisted(() => ({
    blockDate: vi.fn(),
    listUpcomingBlockedDates: vi.fn(),
    unblockDate: vi.fn(),
}));

vi.mock("@/lib/auth", () => authMocks);
vi.mock("@/modules/blocked-dates/blocked-dates.service", () => service);

import {
    blockDateAction,
    getBlockedDatesAction,
    unblockDateAction,
} from "@/modules/blocked-dates/blocked-dates.actions";

const actorId = "550e8400-e29b-41d4-a716-446655440001";
const id = "550e8400-e29b-41d4-a716-446655440000";
const input = { date: "2026-12-30", reason: "Rizal Day" };
const row = { id, ...input };

describe("Blocked dates actions", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        authMocks.requireAdmin.mockResolvedValue({ id: actorId });
        service.listUpcomingBlockedDates.mockResolvedValue([]);
        service.blockDate.mockResolvedValue(row);
        service.unblockDate.mockResolvedValue(row);
    });

    it("refuses anyone who is not an admin", async () => {
        authMocks.requireAdmin.mockRejectedValue(
            new ActionError("FORBIDDEN", "Admin access is required."),
        );

        for (const result of [
            await getBlockedDatesAction(),
            await blockDateAction(input),
            await unblockDateAction(id),
        ]) {
            expect(result).toMatchObject({ success: false, code: "FORBIDDEN" });
        }
        expect(service.listUpcomingBlockedDates).not.toHaveBeenCalled();
        expect(service.blockDate).not.toHaveBeenCalled();
        expect(service.unblockDate).not.toHaveBeenCalled();
    });

    it("loads, blocks, and unblocks as the signed-in admin", async () => {
        await expect(getBlockedDatesAction()).resolves.toEqual({
            success: true,
            data: [],
        });
        await expect(blockDateAction(input)).resolves.toEqual({
            success: true,
            data: row,
        });
        expect(service.blockDate).toHaveBeenCalledWith(input, { actorId });

        await expect(unblockDateAction(id)).resolves.toEqual({
            success: true,
            data: row,
        });
        expect(service.unblockDate).toHaveBeenCalledWith(id, { actorId });
    });

    it("refuses bad input before the service runs", async () => {
        await expect(
            blockDateAction({ date: "2026-02-30", reason: "" }),
        ).resolves.toMatchObject({ success: false, code: "VALIDATION_ERROR" });
        await expect(unblockDateAction("nope")).resolves.toMatchObject({
            success: false,
            code: "VALIDATION_ERROR",
        });
        expect(service.blockDate).not.toHaveBeenCalled();
        expect(service.unblockDate).not.toHaveBeenCalled();
    });
});
