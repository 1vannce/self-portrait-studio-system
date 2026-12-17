import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    transaction: vi.fn(),
    markBookingLinkUsedRepo: vi.fn(),
    insertAuditLogRepo: vi.fn(),
}));

vi.mock("@/db", () => ({ getDb: () => ({ transaction: mocks.transaction }) }));
vi.mock("@/modules/booking-links/booking-links.repository", () => ({
    markBookingLinkUsedRepo: mocks.markBookingLinkUsedRepo,
}));
vi.mock("@/modules/audit-log/audit-log.repository", () => ({
    insertAuditLogRepo: mocks.insertAuditLogRepo,
}));

import {
    BookingLinkUsedError,
    createBookingRepo,
    type BookingPlan,
} from "@/modules/booking/booking.repository";

const now = new Date("2026-12-17T04:00:00.000Z");

function reservation(code: string) {
    return {
        code,
        packageId: "p",
        scheduledAt: now,
        pax: 2,
        pets: 0,
        occasion: null,
        backdrop: "brown",
        packagePrice: "500.00",
        sessionMin: 15,
        overtimeIntervalMin: 15,
        overtimeRate: "100.00",
    };
}

const plan: BookingPlan = {
    linkId: "link",
    customerId: "customer",
    email: "new@example.com",
    now,
    reservations: [reservation("RES-AAAAAA"), reservation("RES-BBBBBB")],
    addons: [{ addonId: "addon", quantity: 1, unitPrice: "40.00" }],
};

function fakeTx(options: { oldEmail: string; failInsertAt?: number }) {
    const inserted: { table: string; values: unknown }[] = [];
    let reservationInserts = 0;
    const tx = {
        select: () => ({
            from: () => ({
                where: () => ({
                    limit: () => Promise.resolve([{ email: options.oldEmail }]),
                }),
            }),
        }),
        update: () => ({ set: () => ({ where: () => Promise.resolve() }) }),
        insert: (table: { code?: unknown; reservationId?: unknown }) => ({
            values: (values: unknown) => {
                const name = "code" in table ? "reservations" : "reservation_addons";
                if (name === "reservations") {
                    reservationInserts += 1;
                    if (reservationInserts === options.failInsertAt) {
                        return {
                            returning: () => Promise.reject({ code: "23P01" }),
                        };
                    }
                    inserted.push({ table: name, values });
                    return {
                        returning: () =>
                            Promise.resolve([
                                {
                                    id: `id-${reservationInserts}`,
                                    code: (values as { code: string }).code,
                                },
                            ]),
                    };
                }
                inserted.push({ table: name, values });
                return Promise.resolve();
            },
        }),
    };
    return { tx, inserted };
}

describe("createBookingRepo", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.markBookingLinkUsedRepo.mockResolvedValue(true);
    });

    it("marks the link used inside the transaction and attaches add-ons to the first reservation", async () => {
        const { tx, inserted } = fakeTx({ oldEmail: "old@example.com" });
        mocks.transaction.mockImplementation((run: (tx: unknown) => unknown) =>
            run(tx),
        );

        const created = await createBookingRepo(plan);

        expect(mocks.markBookingLinkUsedRepo).toHaveBeenCalledWith(
            "link",
            now,
            tx,
        );
        expect(created.map((row) => row.code)).toEqual([
            "RES-AAAAAA",
            "RES-BBBBBB",
        ]);
        const addonRows = inserted.find((row) => row.table === "reservation_addons")
            ?.values as { reservationId: string }[];
        expect(addonRows.map((row) => row.reservationId)).toEqual(["id-1"]);
    });

    it("does not write the email address to the audit log", async () => {
        const { tx } = fakeTx({ oldEmail: "old@example.com" });
        mocks.transaction.mockImplementation((run: (tx: unknown) => unknown) =>
            run(tx),
        );

        await createBookingRepo(plan);

        const logged = JSON.stringify(mocks.insertAuditLogRepo.mock.calls);
        expect(logged).not.toContain("old@example.com");
        expect(logged).not.toContain("new@example.com");
        expect(logged).toContain("changedFields");
    });

    it("lets a conflicting second slot fail the whole transaction", async () => {
        const { tx } = fakeTx({ oldEmail: "new@example.com", failInsertAt: 2 });
        mocks.transaction.mockImplementation((run: (tx: unknown) => unknown) =>
            run(tx),
        );

        await expect(createBookingRepo(plan)).rejects.toMatchObject({
            code: "23P01",
        });
    });

    it("refuses when the link was already used", async () => {
        const { tx } = fakeTx({ oldEmail: "x" });
        mocks.transaction.mockImplementation((run: (tx: unknown) => unknown) =>
            run(tx),
        );
        mocks.markBookingLinkUsedRepo.mockResolvedValue(false);

        await expect(createBookingRepo(plan)).rejects.toBeInstanceOf(
            BookingLinkUsedError,
        );
    });
});
