import { describe, expect, it } from "vitest";

import { buildSeedData, validateSeedData } from "@/db/seed-data";

const NOW = new Date("2026-12-15T02:00:00Z");
const data = buildSeedData(NOW);

function cents(value: string): number {
    return Math.round(Number(value) * 100);
}

describe("Seed data", () => {
    it("passes the shared response DTO validation", () => {
        expect(() => validateSeedData(data)).not.toThrow();
    });

    it("does not store passwords in staff seed data", () => {
        expect(
            data.staff.every((row) => !("password" in row)),
        ).toBe(true);
    });

    it("uses unique ids, contact details, codes, and reservation add-on pairs", () => {
        const allIds = [
            ...data.staff,
            ...data.customers,
            ...data.packages,
            ...data.addons,
            ...data.reservations,
            ...data.reservationAddons,
            ...data.payments,
            ...data.auditLogs,
        ].map((row) => row.id);
        expect(new Set(allIds).size).toBe(allIds.length);

        expect(new Set(data.staff.map((row) => row.email)).size).toBe(
            data.staff.length,
        );
        expect(new Set(data.customers.map((row) => row.email)).size).toBe(
            data.customers.length,
        );
        expect(new Set(data.customers.map((row) => row.mobile)).size).toBe(
            data.customers.length,
        );
        expect(new Set(data.reservations.map((row) => row.code)).size).toBe(
            data.reservations.length,
        );

        const addonPairs = data.reservationAddons.map(
            (row) => `${row.reservationId}:${row.addonId}`,
        );
        expect(new Set(addonPairs).size).toBe(addonPairs.length);
    });

    it("models the Custom Package as quote-only without placeholder terms", () => {
        const customPackage = data.packages.find(
            (row) => row.name === "Custom Package",
        );
        expect(customPackage).toBeDefined();
        expect(customPackage!.isQuoteOnly).toBe(true);
        expect(customPackage!.price).toBeNull();
        expect(customPackage!.sessionMin).toBeNull();

        for (const row of data.packages) {
            if (row.isQuoteOnly) {
                expect(row.price).toBeNull();
                expect(row.sessionMin).toBeNull();
            } else {
                expect(row.price).not.toBeNull();
                expect(row.sessionMin).not.toBeNull();
            }
        }
    });

    it("sets the people included in each package price", () => {
        const includedPax = Object.fromEntries(
            data.packages.map((row) => [row.name, row.includedPax]),
        );
        expect(includedPax).toEqual({
            "Solo/Duo": 2,
            Squad: 4,
            "Custom Package": 1,
        });
        for (const row of data.packages) {
            expect(row.includedPax).toBeLessThanOrEqual(row.maxPax);
        }
    });

    it("never overlaps two reservations that hold their time slot", () => {
        const holdMs = 60 * 60 * 1000;
        const held = data.reservations
            .filter((row) => !["cancelled", "no_show"].includes(row.status))
            .map((row) => row.scheduledAt.getTime())
            .sort((a, b) => a - b);
        for (let index = 1; index < held.length; index += 1) {
            expect(held[index] - held[index - 1]).toBeGreaterThanOrEqual(
                holdMs,
            );
        }
    });

    it("seeds unique blocked dates with a reason", () => {
        expect(data.blockedDates.length).toBeGreaterThan(0);
        const dates = data.blockedDates.map((row) => row.date);
        expect(new Set(dates).size).toBe(dates.length);
        expect(dates).toContain("2026-12-25");
    });

    it("keeps every foreign key and snapshot consistent", () => {
        const staffIds = new Set(data.staff.map((row) => row.id));
        const customerIds = new Set(data.customers.map((row) => row.id));
        const packageById = new Map(data.packages.map((row) => [row.id, row]));
        const addonById = new Map(data.addons.map((row) => [row.id, row]));
        const reservationIds = new Set(data.reservations.map((row) => row.id));

        for (const row of data.reservations) {
            expect(customerIds.has(row.customerId)).toBe(true);
            const pkg = packageById.get(row.packageId);
            expect(pkg).toBeDefined();
            expect(row.packagePrice).toBe(pkg!.price);
            expect(row.sessionMin).toBe(pkg!.sessionMin);
            expect(row.overtimeIntervalMin).toBe(pkg!.overtimeIntervalMin);
            expect(row.overtimeRate).toBe(pkg!.overtimeRate);
            expect(["brown", "white", "black", "gray"]).toContain(row.backdrop);
        }

        for (const row of data.reservationAddons) {
            expect(reservationIds.has(row.reservationId)).toBe(true);
            const addon = addonById.get(row.addonId);
            expect(addon).toBeDefined();
            expect(row.unitPrice).toBe(addon!.price);
            if (!addon!.allowsQuantity) {
                expect(row.quantity).toBe(1);
            }
        }

        for (const row of data.payments) {
            expect(reservationIds.has(row.reservationId)).toBe(true);
            expect(staffIds.has(row.staffId)).toBe(true);
            if (row.method === "qrph") {
                expect(row.referenceNo).toBeTruthy();
            }
        }

        for (const row of data.auditLogs) {
            if (row.staffId !== null) {
                expect(staffIds.has(row.staffId)).toBe(true);
            }
            if (row.recordId !== null) {
                const knownRecords = new Set([
                    ...staffIds,
                    ...customerIds,
                    ...packageById.keys(),
                    ...addonById.keys(),
                    ...reservationIds,
                ]);
                expect(knownRecords.has(row.recordId)).toBe(true);
            }
        }
    });

    it("covers every reservation status with consistent timers", () => {
        const statuses = new Set(data.reservations.map((row) => row.status));
        expect(statuses).toEqual(
            new Set([
                "confirmed",
                "checked_in",
                "in_session",
                "completed",
                "cancelled",
                "no_show",
            ]),
        );

        for (const row of data.reservations) {
            if (row.status === "completed") {
                expect(row.startedAt).not.toBeNull();
                expect(row.endedAt).not.toBeNull();
                expect(row.endedAt!.getTime()).toBeGreaterThanOrEqual(
                    row.startedAt!.getTime(),
                );
            } else if (row.status === "in_session") {
                expect(row.startedAt).not.toBeNull();
                expect(row.endedAt).toBeNull();
            } else {
                expect(row.startedAt).toBeNull();
                expect(row.endedAt).toBeNull();
            }
        }

        const checkedIn = data.reservations.find(
            (row) => row.status === "checked_in",
        )!;
        expect(checkedIn.scheduledAt.getTime()).toBeGreaterThan(NOW.getTime());

        const inSession = data.reservations.find(
            (row) => row.status === "in_session",
        )!;
        expect(inSession.scheduledAt.getTime()).toBeLessThan(NOW.getTime());
    });

    it("keeps payment examples unpaid, partial, and fully paid", () => {
        function totalForReservation(reservationId: string): number {
            const reservation = data.reservations.find(
                (row) => row.id === reservationId,
            )!;
            const addonTotal = data.reservationAddons
                .filter((row) => row.reservationId === reservationId)
                .reduce(
                    (sum, row) => sum + row.quantity * cents(row.unitPrice),
                    0,
                );
            return (
                cents(reservation.packagePrice) +
                addonTotal +
                cents(reservation.overtimeCharge)
            );
        }

        function paidForReservation(reservationId: string): number {
            return data.payments
                .filter((row) => row.reservationId === reservationId)
                .reduce((sum, row) => sum + cents(row.amount), 0);
        }

        const [paid, fullyPaid, , , partiallyPaid, unpaid] =
            data.reservations;
        expect(paidForReservation(paid.id)).toBe(totalForReservation(paid.id));
        expect(paidForReservation(fullyPaid.id)).toBe(
            totalForReservation(fullyPaid.id),
        );
        expect(paidForReservation(partiallyPaid.id)).toBeGreaterThan(0);
        expect(paidForReservation(partiallyPaid.id)).toBeLessThan(
            totalForReservation(partiallyPaid.id),
        );
        expect(paidForReservation(unpaid.id)).toBe(0);
    });

    it("covers every audit action without logging sensitive fields", () => {
        const actions = new Set(data.auditLogs.map((row) => row.action));
        expect(actions).toEqual(
            new Set([
                "create",
                "update",
                "deactivate",
                "login",
                "logout",
                "login_failed",
            ]),
        );

        const failedLogin = data.auditLogs.find(
            (row) => row.action === "login_failed",
        )!;
        expect(failedLogin.staffId).toBeNull();
        expect(failedLogin.recordId).toBeNull();
    });
});
