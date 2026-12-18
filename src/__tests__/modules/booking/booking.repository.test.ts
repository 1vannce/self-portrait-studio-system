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
    customer: {
        type: "existing",
        customerId: "customer",
        email: "new@example.com",
    },
    now,
    reservations: [reservation("RES-AAAAAA"), reservation("RES-BBBBBB")],
    addons: [{ addonId: "addon", quantity: 1, unitPrice: "40.00" }],
};

function fakeTx(options: {
    oldEmail?: string;
    failInsertAt?: number;
    newCustomerId?: string;
}) {
    const inserted: { table: string; values: unknown }[] = [];
    const updates: { table: string; values: unknown }[] = [];
    let reservationInserts = 0;
    const tx = {
        select: () => ({
            from: () => ({
                where: () => ({
                    limit: () =>
                        Promise.resolve(
                            options.oldEmail === undefined
                                ? []
                                : [{ email: options.oldEmail }],
                        ),
                }),
            }),
        }),
        update: (table: { psid?: unknown; email?: unknown }) => ({
            set: (values: unknown) => {
                const name = "psid" in table ? "messenger_contacts" : "customers";
                return {
                    where: () => {
                        updates.push({ table: name, values });
                        return Promise.resolve();
                    },
                };
            },
        }),
        insert: (table: {
            code?: unknown;
            reservationId?: unknown;
            fullName?: unknown;
        }) => ({
            values: (values: unknown) => {
                let name = "reservation_addons";
                if ("code" in table) {
                    name = "reservations";
                } else if ("fullName" in table) {
                    name = "customers";
                }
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
                if (name === "customers") {
                    inserted.push({ table: name, values });
                    return {
                        returning: () =>
                            Promise.resolve([
                                { id: options.newCustomerId ?? "new-customer" },
                            ]),
                    };
                }
                inserted.push({ table: name, values });
                return Promise.resolve();
            },
        }),
    };
    return { tx, inserted, updates };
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

    it("creates a customer with email only and links the Messenger contact", async () => {
        const guestPlan: BookingPlan = {
            ...plan,
            customer: {
                type: "new",
                fullName: "Ana Reyes",
                email: "ana@example.com",
                messengerContactId: "contact",
            },
        };
        const { tx, inserted, updates } = fakeTx({
            newCustomerId: "new-customer",
        });
        mocks.transaction.mockImplementation((run: (tx: unknown) => unknown) =>
            run(tx),
        );

        await createBookingRepo(guestPlan);

        const customerRow = inserted.find((row) => row.table === "customers")
            ?.values as Record<string, unknown>;
        expect(customerRow).toEqual({
            fullName: "Ana Reyes",
            email: "ana@example.com",
        });
        expect(customerRow).not.toHaveProperty("mobile");
        expect(updates).toContainEqual({
            table: "messenger_contacts",
            values: expect.objectContaining({ customerId: "new-customer" }),
        });
        const reservationRows = inserted
            .filter((row) => row.table === "reservations")
            .map((row) => (row.values as { customerId: string }).customerId);
        expect(reservationRows).toEqual(["new-customer", "new-customer"]);
        expect(mocks.insertAuditLogRepo).toHaveBeenCalledWith(
            expect.objectContaining({
                action: "create",
                tableName: "customers",
                recordId: "new-customer",
            }),
            tx,
        );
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
