import { beforeEach, describe, expect, it, vi } from "vitest";

const repo = vi.hoisted(() => ({
    insertAuditLogRepo: vi.fn(),
    getAuditLogsRepo: vi.fn(),
}));

vi.mock("@/modules/audit-log/audit-log.repository", () => repo);

import { getAuditLogs } from "@/modules/audit-log/audit-log.service";

const entry = {
    id: "550e8400-e29b-41d4-a716-446655440000",
    staffId: null,
    action: "login_failed" as const,
    tableName: "staff",
    recordId: null,
    oldValues: null,
    newValues: null,
    ipAddress: null,
    createdAt: new Date("2026-12-16T02:00:00Z"),
};

describe("Audit log service", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        repo.getAuditLogsRepo.mockResolvedValue([entry]);
    });

    it("returns the requested page of entries", async () => {
        await expect(getAuditLogs(10, 20)).resolves.toEqual([entry]);
        expect(repo.getAuditLogsRepo).toHaveBeenCalledWith(10, 20);
        expect(repo.insertAuditLogRepo).not.toHaveBeenCalled();
    });

    it("leaves the page size to the repository when none is given", async () => {
        await getAuditLogs();
        expect(repo.getAuditLogsRepo).toHaveBeenCalledWith(undefined, undefined);
    });
});
