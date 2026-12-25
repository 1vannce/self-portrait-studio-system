import { beforeEach, describe, expect, it, vi } from "vitest";

import { ActionError } from "@/lib/actions";

const mocks = vi.hoisted(() => ({
    requireAdmin: vi.fn(),
    getAuditLogs: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("@/modules/audit-log/audit-log.service", () => ({
    getAuditLogs: mocks.getAuditLogs,
}));

import { getAuditLogsAction } from "@/modules/audit-log/audit-log.actions";

describe("getAuditLogsAction", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.getAuditLogs.mockResolvedValue([]);
    });

    it("reads the first 50 entries by default for an admin", async () => {
        await expect(getAuditLogsAction()).resolves.toEqual({
            success: true,
            data: [],
        });
        expect(mocks.getAuditLogs).toHaveBeenCalledWith(50, 0);
    });

    it("reads nothing when the caller is not an admin", async () => {
        mocks.requireAdmin.mockRejectedValueOnce(
            new ActionError("FORBIDDEN", "Admins only."),
        );

        await expect(getAuditLogsAction()).resolves.toMatchObject({
            success: false,
            code: "FORBIDDEN",
        });
        expect(mocks.getAuditLogs).not.toHaveBeenCalled();
    });

    it("refuses a page outside the limits", async () => {
        await expect(
            getAuditLogsAction({ limit: 101 }),
        ).resolves.toMatchObject({ success: false, code: "VALIDATION_ERROR" });
        expect(mocks.getAuditLogs).not.toHaveBeenCalled();
    });
});
