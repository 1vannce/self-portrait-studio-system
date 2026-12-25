import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const actionMocks = vi.hoisted(() => ({
    takeReservationStepAction: vi.fn(),
    getBookingOptionsAction: vi.fn(),
    setReservationAddonAction: vi.fn(),
    rescheduleReservationAction: vi.fn(),
    getStartTimesAction: vi.fn(),
}));
const recordPaymentAction = vi.hoisted(() => vi.fn());
const notify = vi.hoisted(() => vi.fn());

vi.mock("@/components/shell/useFrontDesk", () => ({
    useFrontDesk: () => ({ notify }),
}));
vi.mock("@/modules/reservations/reservation.actions", () => actionMocks);
vi.mock("@/modules/payments/payment.actions", () => ({ recordPaymentAction }));

import ReservationPanel from "@/modules/reservations/components/ReservationPanel";
import type { ReservationReadDTO } from "@/schemas";

const id = "550e8400-e29b-41d4-a716-446655440000";
const tenAm = new Date("2026-12-22T10:00:00+08:00");
const reservation: ReservationReadDTO = {
    id,
    code: "RES-ABC234",
    customerId: id,
    customerName: "Ana Reyes",
    packageId: id,
    packageName: "Solo/Duo",
    scheduledAt: tenAm,
    pax: 2,
    pets: 0,
    occasion: null,
    backdrop: "brown",
    status: "confirmed",
    packagePrice: "500.00",
    sessionMin: 15,
    overtimeIntervalMin: 15,
    overtimeRate: "150.00",
    startedAt: null,
    endedAt: null,
    overtimeCharge: "0.00",
    createdAt: tenAm,
    updatedAt: tenAm,
    addOns: [],
    payments: [],
};

const onChanged = vi.fn();

function show(changes: Partial<ReservationReadDTO> = {}) {
    render(
        <ReservationPanel
            reservation={{ ...reservation, ...changes }}
            emptyText="Pick one"
            onChanged={onChanged}
        />,
    );
}

function button(name: string) {
    return screen.queryByRole("button", { name });
}

describe("ReservationPanel", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.useFakeTimers({
            now: new Date("2026-12-22T10:05:00+08:00"),
            shouldAdvanceTime: true,
        });
    });
    afterEach(() => {
        vi.useRealTimers();
    });

    it("checks a customer in and passes the update on", async () => {
        const updated = { ...reservation, status: "checked_in" as const };
        actionMocks.takeReservationStepAction.mockResolvedValue({
            success: true,
            data: updated,
        });
        show();
        fireEvent.click(screen.getByRole("button", { name: "Check in" }));

        await waitFor(() => expect(onChanged).toHaveBeenCalledWith(updated));
        expect(actionMocks.takeReservationStepAction).toHaveBeenCalledWith(
            id,
            "check_in",
        );
        expect(notify).toHaveBeenCalledWith("Ana Reyes checked in");
    });

    it("shows why a step was refused", async () => {
        actionMocks.takeReservationStepAction.mockResolvedValue({
            success: false,
            code: "CONFLICT",
            error: "This reservation has already moved on.",
        });
        show();
        fireEvent.click(screen.getByRole("button", { name: "Check in" }));

        expect(
            await screen.findByText("This reservation has already moved on."),
        ).toBeTruthy();
        expect(onChanged).not.toHaveBeenCalled();
    });

    it("offers no-show only after the grace period", () => {
        show();
        expect(button("No-show")).toBeNull();
        vi.setSystemTime(new Date("2026-12-22T10:11:00+08:00"));
        show({ code: "RES-LATE23" });
        expect(button("No-show")).toBeTruthy();
    });

    it("asks before completing, and says what overtime will cost", async () => {
        actionMocks.takeReservationStepAction.mockResolvedValue({
            success: true,
            data: reservation,
        });
        show({
            status: "in_session",
            startedAt: new Date("2026-12-22T09:30:00+08:00"),
        });
        // 35 minutes on a 15-minute package: one full overtime interval.
        fireEvent.click(
            screen.getByRole("button", { name: "Complete session" }),
        );
        const dialog = screen.getByRole("dialog");
        expect(dialog.textContent).toContain("adds ₱150.00 of overtime");
        expect(actionMocks.takeReservationStepAction).not.toHaveBeenCalled();

        const confirm = [...dialog.querySelectorAll("button")].find(
            (item) => item.textContent === "Complete session",
        );
        fireEvent.click(confirm as HTMLButtonElement);
        await waitFor(() =>
            expect(actionMocks.takeReservationStepAction).toHaveBeenCalledWith(
                id,
                "complete_session",
            ),
        );
    });

    it("leaves a reversed payment off the bill and asks for payment again", () => {
        const payment = {
            id,
            reservationId: id,
            staffId: id,
            method: "cash" as const,
            amount: "500.00",
            referenceNo: null,
            paidAt: tenAm,
            createdAt: tenAm,
            updatedAt: tenAm,
        };
        show({
            status: "completed",
            payments: [
                {
                    ...payment,
                    reversal: { reason: "Wrong amount", reversedAt: tenAm },
                },
            ],
        });
        expect(button("Record payment")).toBeTruthy();
        expect(button("Print receipt")).toBeNull();
        expect(screen.queryByText("−₱500.00")).toBeNull();
        expect(screen.getByText("Unpaid ₱500.00")).toBeTruthy();
    });

    it("takes payment only for a completed session that still has a balance", async () => {
        show({ status: "checked_in" });
        expect(button("Record payment")).toBeNull();

        recordPaymentAction.mockResolvedValue({
            success: true,
            data: reservation,
        });
        show({ status: "completed", code: "RES-DONE23" });
        fireEvent.click(screen.getByRole("button", { name: "Record payment" }));
        fireEvent.click(screen.getByRole("button", { name: "QRPh" }));
        fireEvent.change(screen.getByLabelText("QRPh reference number"), {
            target: { value: " 123456 " },
        });
        fireEvent.submit(
            screen.getByRole("dialog").querySelector("form") as HTMLFormElement,
        );

        await waitFor(() =>
            expect(recordPaymentAction).toHaveBeenCalledWith({
                reservationId: id,
                method: "qrph",
                expectedBalance: "500.00",
                amount: "500.00",
                referenceNo: "123456",
            }),
        );
    });

    it("offers nothing to do on a cancelled reservation", () => {
        show({ status: "cancelled" });
        for (const name of ["Check in", "Add-ons", "Cancel", "Reschedule"]) {
            expect(button(name)).toBeNull();
        }
    });

    it("asks before adding to a completed session, and lists add-ons no longer offered", async () => {
        const addonId = "550e8400-e29b-41d4-a716-446655440009";
        actionMocks.getBookingOptionsAction.mockResolvedValue({
            success: true,
            data: {
                packages: [],
                addons: [
                    {
                        id: addonId,
                        name: "Extra Print",
                        price: "40.00",
                        allowsQuantity: true,
                    },
                ],
            },
        });
        actionMocks.setReservationAddonAction.mockResolvedValue({
            success: true,
            data: reservation,
        });
        show({
            status: "completed",
            addOns: [
                {
                    id,
                    reservationId: id,
                    addonId: id,
                    name: "Old Frame",
                    quantity: 1,
                    unitPrice: "90.00",
                },
            ] as ReservationReadDTO["addOns"],
        });
        fireEvent.click(screen.getByRole("button", { name: "Add-ons" }));

        expect(await screen.findByText("Old Frame")).toBeTruthy();
        fireEvent.click(
            screen.getByRole("button", { name: /(add|increase).*extra print/i }),
        );
        expect(actionMocks.setReservationAddonAction).not.toHaveBeenCalled();

        fireEvent.click(screen.getByRole("button", { name: "Add to bill" }));
        await waitFor(() =>
            expect(actionMocks.setReservationAddonAction).toHaveBeenCalledWith(
                id,
                { addonId, quantity: 1 },
            ),
        );
    });
});
