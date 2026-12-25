import { beforeEach, describe, expect, it, vi } from "vitest";

import { blockedDates } from "@/db/schemas";

const dbMocks = vi.hoisted(() => ({
    select: vi.fn(),
    transaction: vi.fn(),
}));
const auditMock = vi.hoisted(() => vi.fn());

vi.mock("@/db", () => ({
    getDb: () => ({
        select: dbMocks.select,
        transaction: dbMocks.transaction,
    }),
}));
vi.mock("@/modules/audit-log/audit-log.repository", () => ({
    insertAuditLogRepo: auditMock,
}));

import {
    deleteBlockedDateRepo,
    getConfirmedStartsRepo,
    insertBlockedDateRepo,
    listBlockedDatesRepo,
} from "@/modules/blocked-dates/blocked-dates.repository";

const context = { actorId: "550e8400-e29b-41d4-a716-446655440001" };
const timestamp = new Date("2026-12-16T02:00:00Z");
const row = {
    id: "550e8400-e29b-41d4-a716-446655440000",
    date: "2026-12-30",
    reason: "Rizal Day",
    createdAt: timestamp,
    updatedAt: timestamp,
};

function selectBuilder(result: unknown[]) {
    const builder: Record<string, unknown> = {};
    for (const method of ["from", "where", "orderBy", "limit", "for"]) {
        builder[method] = vi.fn(() => builder);
    }
    builder.then = (
        resolve: (value: unknown[]) => unknown,
        reject: (reason: unknown) => unknown,
    ) => Promise.resolve(result).then(resolve, reject);
    return builder;
}

function mockTransaction(existing: unknown[]) {
    const deleteWhere = vi.fn(async () => undefined);
    const values = vi.fn(() => ({ returning: vi.fn(async () => [row]) }));
    const tx = {
        select: vi.fn(() => selectBuilder(existing)),
        insert: vi.fn(() => ({ values })),
        delete: vi.fn(() => ({ where: deleteWhere })),
    };
    dbMocks.transaction.mockImplementation(async (callback) => callback(tx));
    return { tx, values };
}

describe("Blocked dates repository", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        auditMock.mockResolvedValue({});
    });

    it("lists blocked dates and confirmed starts", async () => {
        const start = new Date("2026-12-30T01:00:00Z");
        dbMocks.select
            .mockReturnValueOnce(selectBuilder([row]))
            .mockReturnValueOnce(selectBuilder([{ scheduledAt: start }]));

        await expect(listBlockedDatesRepo("2026-12-25")).resolves.toEqual([
            row,
        ]);
        await expect(getConfirmedStartsRepo(timestamp)).resolves.toEqual([
            start,
        ]);
    });

    it("blocks a date and writes its audit log in one transaction", async () => {
        const { tx, values } = mockTransaction([]);

        await expect(
            insertBlockedDateRepo(
                { date: row.date, reason: row.reason },
                context,
            ),
        ).resolves.toEqual(row);

        expect(tx.insert).toHaveBeenCalledWith(blockedDates);
        expect(values).toHaveBeenCalledWith({
            date: row.date,
            reason: row.reason,
        });
        expect(auditMock).toHaveBeenCalledWith(
            {
                staffId: context.actorId,
                action: "create",
                tableName: "blocked_dates",
                recordId: row.id,
                oldValues: null,
                newValues: { date: row.date, reason: row.reason },
            },
            tx,
        );
    });

    it("unblocks a date and keeps what it was in the audit log", async () => {
        const { tx } = mockTransaction([row]);
        const check = vi.fn();

        await expect(
            deleteBlockedDateRepo(row.id, check, context),
        ).resolves.toEqual(row);

        expect(check).toHaveBeenCalledWith(row);
        expect(tx.delete).toHaveBeenCalledWith(blockedDates);
        expect(auditMock).toHaveBeenCalledWith(
            expect.objectContaining({
                action: "deactivate",
                recordId: row.id,
                oldValues: { date: row.date, reason: row.reason },
                newValues: null,
            }),
            tx,
        );
    });

    it("deletes nothing when the check refuses or the row is gone", async () => {
        const refused = mockTransaction([row]);
        await expect(
            deleteBlockedDateRepo(
                row.id,
                () => {
                    throw new Error("refused");
                },
                context,
            ),
        ).rejects.toThrow("refused");
        expect(refused.tx.delete).not.toHaveBeenCalled();

        const missing = mockTransaction([]);
        await expect(
            deleteBlockedDateRepo(row.id, vi.fn(), context),
        ).resolves.toBeNull();
        expect(missing.tx.delete).not.toHaveBeenCalled();
        expect(auditMock).not.toHaveBeenCalled();
    });
});
