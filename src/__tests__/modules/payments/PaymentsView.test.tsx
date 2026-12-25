import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    getReservationsAction: vi.fn(),
    recordPaymentAction: vi.fn(),
    reversePaymentAction: vi.fn(),
    notify: vi.fn(),
    role: "Admin",
}));
vi.mock("@/components/shell/useFrontDesk", () => ({
    useFrontDesk: () => ({
        version: 0,
        notify: mocks.notify,
        role: mocks.role,
    }),
}));
vi.mock("@/modules/reservations/reservation.actions", () => ({
    getReservationsAction: mocks.getReservationsAction,
}));
vi.mock("@/modules/payments/payment.actions", () => ({
    recordPaymentAction: mocks.recordPaymentAction,
    reversePaymentAction: mocks.reversePaymentAction,
}));

import { formatDateTime } from "@/lib/format";
import PaymentsView from "@/modules/payments/components/PaymentsView";
import type { PaymentReadDTO, ReservationReadDTO } from "@/schemas";

const id = "550e8400-e29b-41d4-a716-446655440000";
const now = new Date();
const payment: PaymentReadDTO = {
    id,
    reservationId: id,
    staffId: id,
    method: "cash",
    amount: "1000.00",
    referenceNo: null,
    paidAt: now,
    createdAt: now,
    updatedAt: now,
    reversal: null,
};
const paid: ReservationReadDTO = {
    id,
    code: "RES-ABC234",
    customerId: id,
    customerName: "Ana Reyes",
    packageId: id,
    packageName: "Squad",
    scheduledAt: now,
    pax: 4,
    pets: 0,
    occasion: null,
    backdrop: "brown",
    status: "completed",
    packagePrice: "1000.00",
    sessionMin: 30,
    overtimeIntervalMin: 15,
    overtimeRate: "150.00",
    startedAt: now,
    endedAt: now,
    overtimeCharge: "0.00",
    createdAt: now,
    updatedAt: now,
    addOns: [],
    payments: [payment],
};
const reversed: ReservationReadDTO = {
    ...paid,
    payments: [
        { ...payment, reversal: { reason: "Wrong amount", reversedAt: now } },
    ],
};

const reverseButton = {
    name: `Reverse ₱1,000.00 payment from Ana Reyes, paid ${formatDateTime(now)}`,
};

describe("PaymentsView", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.role = "Admin";
        mocks.getReservationsAction.mockResolvedValue({
            success: true,
            data: [paid],
        });
    });

    it("lets an admin reverse a payment, which then goes back to the balance", async () => {
        mocks.reversePaymentAction.mockResolvedValue({
            success: true,
            data: reversed,
        });
        render(<PaymentsView />);
        await screen.findByText("Nothing to collect");
        fireEvent.click(screen.getByRole("button", reverseButton));
        fireEvent.change(screen.getByLabelText("Why is this payment wrong?"), {
            target: { value: " Wrong amount " },
        });
        fireEvent.click(screen.getByRole("button", { name: "Reverse payment" }));

        await screen.findByRole("button", {
            name: "Record payment for Ana Reyes",
        });
        expect(mocks.reversePaymentAction).toHaveBeenCalledWith({
            paymentId: id,
            reason: "Wrong amount",
        });
        expect(screen.getByText("Wrong amount")).toBeTruthy();
        expect(screen.queryByRole("button", reverseButton)).toBeNull();
        expect(mocks.notify).toHaveBeenCalledWith(
            "Payment reversed for Ana Reyes",
        );
    });

    it("keeps the dialog open and shows why a reversal was refused", async () => {
        mocks.reversePaymentAction.mockResolvedValue({
            success: false,
            code: "CONFLICT",
            error: "This payment is already reversed.",
        });
        render(<PaymentsView />);
        fireEvent.click(await screen.findByRole("button", reverseButton));
        fireEvent.click(screen.getByRole("button", { name: "Reverse payment" }));
        await screen.findByText("This payment is already reversed.");
        expect(mocks.notify).not.toHaveBeenCalled();
    });

    it("shows the other admin's reversal behind the dialog", async () => {
        mocks.getReservationsAction
            .mockResolvedValueOnce({ success: true, data: [paid] })
            .mockResolvedValueOnce({ success: true, data: [reversed] });
        mocks.reversePaymentAction.mockResolvedValue({
            success: false,
            code: "CONFLICT",
            error: "This payment is already reversed.",
        });
        render(<PaymentsView />);
        fireEvent.click(await screen.findByRole("button", reverseButton));
        fireEvent.click(screen.getByRole("button", { name: "Reverse payment" }));

        await screen.findByText("Wrong amount");
        expect(screen.getByText("This payment is already reversed.")).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Keep payment" }));
        expect(screen.queryByRole("button", reverseButton)).toBeNull();
    });

    it("leaves a reversed payment out of what was collected today", async () => {
        mocks.getReservationsAction.mockResolvedValue({
            success: true,
            data: [reversed],
        });
        const { container } = render(<PaymentsView />);
        await screen.findByText("Wrong amount");
        const summary = container.querySelector(".payments-summary");
        expect(summary?.textContent).toContain("₱0.00 in cash");
    });

    it("does not offer reversals to staff who are not admins", async () => {
        mocks.role = "Staff";
        render(<PaymentsView />);
        await waitFor(() => expect(screen.getByText("RES-ABC234")).toBeTruthy());
        expect(screen.queryByRole("button", reverseButton)).toBeNull();
    });
});
