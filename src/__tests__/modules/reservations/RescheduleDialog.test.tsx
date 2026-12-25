import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const actionMocks = vi.hoisted(() => ({
    rescheduleReservationAction: vi.fn(),
    getStartTimesAction: vi.fn(),
}));

vi.mock("@/modules/reservations/reservation.actions", () => actionMocks);

import RescheduleDialog from "@/modules/reservations/components/RescheduleDialog";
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

const onClose = vi.fn();
const onSaved = vi.fn();

function openHours(date: string) {
    return {
        success: true,
        data: {
            date,
            isBlocked: false,
            startTimes: [
                {
                    startTime: "14:00",
                    status: "open",
                    scheduledAt: new Date(`${date}T14:00:00+08:00`),
                },
            ],
        },
    };
}

function show() {
    render(
        <RescheduleDialog
            reservation={reservation}
            onClose={onClose}
            onSaved={onSaved}
        />,
    );
}

async function pickTwoPm() {
    fireEvent.click(await screen.findByRole("button", { name: "2 PM" }));
}

function submit() {
    fireEvent.click(screen.getByRole("button", { name: "Reschedule" }));
}

describe("RescheduleDialog", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.useFakeTimers({
            now: new Date("2026-12-22T09:00:00+08:00"),
            shouldAdvanceTime: true,
        });
        actionMocks.getStartTimesAction.mockImplementation(
            async (_kind: string, date: string) => openHours(date),
        );
    });
    afterEach(() => {
        vi.useRealTimers();
    });

    it("sends the new date and start time", async () => {
        const updated = { ...reservation, code: "RES-NEW234" };
        actionMocks.rescheduleReservationAction.mockResolvedValue({
            success: true,
            data: updated,
        });
        show();
        fireEvent.change(screen.getByLabelText("New date"), {
            target: { value: "2026-12-24" },
        });
        await pickTwoPm();
        submit();

        await waitFor(() => expect(onSaved).toHaveBeenCalledWith(updated));
        expect(actionMocks.rescheduleReservationAction).toHaveBeenCalledWith(
            id,
            { date: "2026-12-24", startTime: "14:00" },
        );
    });

    it("needs a start time, also after the date changes", async () => {
        show();
        await pickTwoPm();
        fireEvent.change(screen.getByLabelText("New date"), {
            target: { value: "2026-12-24" },
        });
        await screen.findByRole("button", { name: "2 PM" });
        submit();

        expect(screen.getByRole("alert").textContent).toBe(
            "Pick a start time.",
        );
        expect(actionMocks.rescheduleReservationAction).not.toHaveBeenCalled();
    });

    it("stays open on a taken time, clears it, and loads the hours again", async () => {
        actionMocks.rescheduleReservationAction.mockResolvedValue({
            success: false,
            code: "CONFLICT",
            error: "That time was just taken.",
        });
        show();
        await pickTwoPm();
        submit();

        expect(
            await screen.findByText("That time was just taken."),
        ).toBeTruthy();
        expect(screen.getByRole("dialog")).toBeTruthy();
        expect(onSaved).not.toHaveBeenCalled();
        expect(onClose).not.toHaveBeenCalled();
        await waitFor(() =>
            expect(actionMocks.getStartTimesAction).toHaveBeenCalledTimes(2),
        );
        expect(
            screen
                .getByRole("button", { name: "2 PM" })
                .getAttribute("aria-pressed"),
        ).toBe("false");
    });

    it("keeps the chosen time when the server cannot be reached", async () => {
        actionMocks.rescheduleReservationAction.mockRejectedValue(
            new Error("offline"),
        );
        show();
        await pickTwoPm();
        submit();

        expect(
            await screen.findByText(
                "Could not reach the server. Check the connection and try again.",
            ),
        ).toBeTruthy();
        expect(
            screen
                .getByRole("button", { name: "2 PM" })
                .getAttribute("aria-pressed"),
        ).toBe("true");
        expect(onClose).not.toHaveBeenCalled();
    });

    it("closes without saving when the current time is kept", async () => {
        show();
        await pickTwoPm();
        fireEvent.click(
            screen.getByRole("button", { name: "Keep current time" }),
        );

        expect(onClose).toHaveBeenCalled();
        expect(actionMocks.rescheduleReservationAction).not.toHaveBeenCalled();
    });
});
