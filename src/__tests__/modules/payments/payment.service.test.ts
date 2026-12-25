import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    insertPaymentRepo: vi.fn(),
    insertPaymentReversalRepo: vi.fn(),
    getReservationById: vi.fn(),
}));

vi.mock("@/modules/payments/payment.repository", () => ({
    insertPaymentRepo: mocks.insertPaymentRepo,
    insertPaymentReversalRepo: mocks.insertPaymentReversalRepo,
}));
vi.mock("@/modules/reservations/reservation.service", () => ({
    getReservationById: mocks.getReservationById,
}));

import {
    recordPayment,
    reversePayment,
} from "@/modules/payments/payment.service";

const actor = { actorId: "550e8400-e29b-41d4-a716-446655440001" };
const reservationId = "550e8400-e29b-41d4-a716-446655440000";
const now = new Date("2026-12-22T04:00:00Z");
const expectedBalance = "530.10";

// 500 + 2 x 40.05 + 150 overtime - 200 paid = 530.10 balance.
const bill = {
    status: "completed",
    packagePrice: "500.00",
    overtimeCharge: "150.00",
    addons: [{ quantity: 2, unitPrice: "40.05" }],
    payments: [{ amount: "200.00", referenceNo: "REF-1" }],
};

function useBill(overrides: Partial<typeof bill> = {}) {
    mocks.insertPaymentRepo.mockImplementation(async (_input, check) => {
        check({ ...bill, ...overrides });
        return true;
    });
}

describe("recordPayment", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        useBill();
        mocks.getReservationById.mockResolvedValue({ id: reservationId });
    });

    it("saves a payment up to the balance with the signed-in staff and time", async () => {
        await recordPayment(
            {
                    reservationId,
                    method: "cash",
                    amount: "530.10",
                    expectedBalance,
                },
            actor,
            now,
        );
        expect(mocks.insertPaymentRepo).toHaveBeenCalledWith(
            {
                    reservationId,
                    method: "cash",
                    amount: "530.10",
                    expectedBalance,
                },
            expect.any(Function),
            { ...actor, now },
        );
    });

    it("refuses one centavo more than the balance", async () => {
        await expect(
            recordPayment(
                {
                    reservationId,
                    method: "cash",
                    amount: "530.11",
                    expectedBalance,
                },
                actor,
            ),
        ).rejects.toMatchObject({
            code: "CONFLICT",
            message: "The balance is only ₱530.10.",
        });
    });

    it("refuses payment before the session is completed or once it is paid", async () => {
        const payment = {
            reservationId,
            method: "cash" as const,
            amount: "10.00",
            expectedBalance,
        };
        useBill({ status: "in_session" });
        await expect(recordPayment(payment, actor)).rejects.toMatchObject({
            message: "Complete the session before recording a payment.",
        });
        useBill({ payments: [{ amount: "730.10", referenceNo: null as never }] });
        await expect(recordPayment(payment, actor)).rejects.toMatchObject({
            message: "This reservation is already paid in full.",
        });
    });

    it("refuses a retry of a partial payment that was already saved", async () => {
        const partial = {
            reservationId,
            method: "cash" as const,
            amount: "100.00",
            expectedBalance,
        };
        useBill({
            payments: [
                { amount: "200.00", referenceNo: "REF-1" },
                { amount: "100.00", referenceNo: null as never },
            ],
        });
        await expect(recordPayment(partial, actor)).rejects.toMatchObject({
            code: "CONFLICT",
            message: expect.stringContaining("The balance is now ₱430.10."),
        });
    });

    it("needs a QRPh reference and refuses it twice on one reservation", async () => {
        await expect(
            recordPayment(
                {
                    reservationId,
                    method: "qrph",
                    amount: "10.00",
                    expectedBalance,
                },
                actor,
            ),
        ).rejects.toThrow("Enter the QRPh reference number.");
        expect(mocks.insertPaymentRepo).not.toHaveBeenCalled();

        await expect(
            recordPayment(
                {
                    reservationId,
                    method: "qrph",
                    amount: "10.00",
                    referenceNo: "REF-1",
                    expectedBalance,
                },
                actor,
            ),
        ).rejects.toMatchObject({ code: "CONFLICT" });
    });

    it("refuses zero, and a reservation that does not exist", async () => {
        await expect(
            recordPayment({
                    reservationId,
                    method: "cash",
                    amount: "0",
                    expectedBalance,
                }, actor),
        ).rejects.toThrow("greater than zero");
        mocks.insertPaymentRepo.mockResolvedValue(false);
        await expect(
            recordPayment({
                    reservationId,
                    method: "cash",
                    amount: "1",
                    expectedBalance,
                }, actor),
        ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
});

describe("reversePayment", () => {
    const paymentId = "550e8400-e29b-41d4-a716-446655440030";
    const input = { paymentId, reason: "  Wrong amount  " };

    function givenPayment(isReversed: boolean) {
        mocks.insertPaymentReversalRepo.mockImplementation(
            async (_input, check) => {
                check({ isReversed });
                return reservationId;
            },
        );
    }

    beforeEach(() => {
        vi.clearAllMocks();
        givenPayment(false);
        mocks.getReservationById.mockResolvedValue({ id: reservationId });
    });

    it("saves the reason with the signed-in admin and time", async () => {
        await expect(reversePayment(input, actor, now)).resolves.toEqual({
            id: reservationId,
        });
        expect(mocks.insertPaymentReversalRepo).toHaveBeenCalledWith(
            { paymentId, reason: "Wrong amount" },
            expect.any(Function),
            { ...actor, now },
        );
        expect(mocks.getReservationById).toHaveBeenCalledWith(reservationId);
    });

    it("refuses a payment that is already reversed", async () => {
        givenPayment(true);
        await expect(reversePayment(input, actor)).rejects.toMatchObject({
            code: "CONFLICT",
        });
    });

    it("refuses a blank reason and a payment that does not exist", async () => {
        await expect(
            reversePayment({ paymentId, reason: "   " }, actor),
        ).rejects.toThrow("Enter why this payment is wrong.");
        expect(mocks.insertPaymentReversalRepo).not.toHaveBeenCalled();

        mocks.insertPaymentReversalRepo.mockResolvedValue(null);
        await expect(reversePayment(input, actor)).rejects.toMatchObject({
            code: "NOT_FOUND",
            message: "Payment not found.",
        });
    });
});
