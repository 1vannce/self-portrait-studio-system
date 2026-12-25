import { beforeEach, describe, expect, it, vi } from "vitest";

const dbMocks = vi.hoisted(() => ({
    select: vi.fn(),
    insert: vi.fn(),
    transaction: vi.fn(),
}));
const insertAuditLogRepo = vi.hoisted(() => vi.fn());

vi.mock("@/db", () => ({ getDb: () => dbMocks }));
vi.mock("@/modules/audit-log/audit-log.repository", () => ({
    insertAuditLogRepo,
}));

import {
    insertBookingLinkRepo,
    markBookingLinkUsedRepo,
} from "@/modules/booking-links/booking-links.repository";

const now = new Date("2026-12-17T04:00:00.000Z");
const ownerId = "11111111-1111-4111-8111-111111111111";
const staffId = "22222222-2222-4222-8222-222222222222";
const linkId = "33333333-3333-4333-8333-333333333333";

function selectReturning(rows: unknown[]) {
    return () => ({
        from: () => ({
            where: () => ({ limit: () => Promise.resolve(rows) }),
        }),
    });
}

/** A transaction that records its writes and answers with the given rows. */
function fakeTx(options: { link: unknown[]; marked: unknown[] }) {
    const steps: string[] = [];
    const tx = {
        select: () => ({
            from: () => ({
                where: () => ({
                    limit: () => Promise.resolve(options.link),
                    orderBy: () => ({
                        for: (mode: string) => {
                            steps.push(`lock:${mode}`);
                            return Promise.resolve([]);
                        },
                    }),
                }),
            }),
        }),
        update: () => ({
            set: (values: object) => ({
                where: () => {
                    steps.push(Object.keys(values).join());
                    return { returning: () => Promise.resolve(options.marked) };
                },
            }),
        }),
    };
    return { tx: tx as never, steps };
}

describe("Booking link repository", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it.each([
        { customerId: ownerId, messengerContactId: null },
        { customerId: null, messengerContactId: ownerId },
    ])(
        "locks the owner's open links, marks one used, then revokes the rest",
        async (link) => {
            const { tx, steps } = fakeTx({
                link: [link],
                marked: [{ id: "link" }],
            });

            await expect(markBookingLinkUsedRepo("link", now, tx)).resolves.toBe(
                true,
            );
            expect(steps).toEqual(["lock:update", "usedAt", "revokedAt"]);
        },
    );

    it("revokes nothing when the link was already used, revoked, or expired", async () => {
        const { tx, steps } = fakeTx({
            link: [{ customerId: ownerId, messengerContactId: null }],
            marked: [],
        });

        await expect(markBookingLinkUsedRepo("link", now, tx)).resolves.toBe(
            false,
        );
        expect(steps).not.toContain("revokedAt");
    });

    it("reports failure for a link that does not exist", async () => {
        const { tx, steps } = fakeTx({ link: [], marked: [] });

        await expect(markBookingLinkUsedRepo("link", now, tx)).resolves.toBe(
            false,
        );
        expect(steps).toEqual([]);
    });

    // The mocked database has no update, so revoking here would throw.
    it.each([{ customerId: ownerId }, { messengerContactId: ownerId }])(
        "stores a new link and leaves earlier ones open",
        async (owner) => {
            const values = vi.fn().mockResolvedValue(undefined);
            dbMocks.select.mockImplementation(selectReturning([{ id: ownerId }]));
            dbMocks.insert.mockReturnValue({ values });

            await insertBookingLinkRepo({
                ...owner,
                tokenHash: "hash",
                expiresAt: now,
                createdByStaffId: null,
            });

            expect(values).toHaveBeenCalledWith({
                ...owner,
                tokenHash: "hash",
                expiresAt: now,
                createdByStaffId: null,
            });
            expect(insertAuditLogRepo).not.toHaveBeenCalled();
        },
    );

    it("audits a link staff create, in the same transaction and without the hash", async () => {
        const tx = {
            insert: () => ({
                values: () => ({
                    returning: () => Promise.resolve([{ id: linkId }]),
                }),
            }),
        };
        dbMocks.select.mockImplementation(selectReturning([{ id: ownerId }]));
        dbMocks.transaction.mockImplementation(
            (run: (executor: typeof tx) => Promise<void>) => run(tx),
        );

        await insertBookingLinkRepo({
            customerId: ownerId,
            tokenHash: "hash",
            expiresAt: now,
            createdByStaffId: staffId,
        });

        expect(dbMocks.insert).not.toHaveBeenCalled();
        expect(insertAuditLogRepo).toHaveBeenCalledWith(
            {
                staffId,
                action: "create",
                tableName: "booking_links",
                recordId: linkId,
                oldValues: null,
                newValues: {
                    customerId: ownerId,
                    expiresAt: now.toISOString(),
                },
            },
            tx,
        );
    });

    it("refuses to issue a link for a customer that does not exist", async () => {
        dbMocks.select.mockImplementation(selectReturning([]));

        await expect(
            insertBookingLinkRepo({
                customerId: ownerId,
                tokenHash: "hash",
                expiresAt: now,
                createdByStaffId: null,
            }),
        ).rejects.toMatchObject({ code: "NOT_FOUND" });
        expect(dbMocks.insert).not.toHaveBeenCalled();
    });
});
