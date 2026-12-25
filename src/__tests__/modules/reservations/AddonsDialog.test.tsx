import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const actionMocks = vi.hoisted(() => ({
    getBookingOptionsAction: vi.fn(),
    setReservationAddonAction: vi.fn(),
}));

vi.mock("@/modules/reservations/reservation.actions", () => actionMocks);

import AddonsDialog from "@/modules/reservations/components/AddonsDialog";
import type { ReservationReadDTO } from "@/schemas";

const id = "550e8400-e29b-41d4-a716-446655440000";
const printId = "550e8400-e29b-41d4-a716-446655440001";
const usbId = "550e8400-e29b-41d4-a716-446655440002";
const frameId = "550e8400-e29b-41d4-a716-446655440003";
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
    status: "checked_in",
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

/** An add-on already on the reservation, priced when it was added. */
function line(addonId: string, name: string, quantity: number, price: string) {
    return {
        id: addonId,
        reservationId: id,
        addonId,
        name,
        quantity,
        unitPrice: price,
        createdAt: tenAm,
        updatedAt: tenAm,
    };
}

const onClose = vi.fn();
const onChanged = vi.fn();

function show(changes: Partial<ReservationReadDTO> = {}) {
    render(
        <AddonsDialog
            reservation={{ ...reservation, ...changes }}
            onClose={onClose}
            onChanged={onChanged}
        />,
    );
}

function button(name: string) {
    return screen.getByRole("button", { name }) as HTMLButtonElement;
}

async function loaded() {
    await screen.findByRole("button", { name: "Add Extra Print" });
}

describe("AddonsDialog", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        actionMocks.getBookingOptionsAction.mockResolvedValue({
            success: true,
            data: {
                packages: [],
                addons: [
                    {
                        id: printId,
                        name: "Extra Print",
                        price: "40.00",
                        allowsQuantity: true,
                    },
                    {
                        id: usbId,
                        name: "USB",
                        price: "100.00",
                        allowsQuantity: false,
                    },
                ],
            },
        });
        actionMocks.setReservationAddonAction.mockResolvedValue({
            success: true,
            data: reservation,
        });
    });

    it("saves each change as it is made", async () => {
        show({ addOns: [line(printId, "Extra Print", 2, "35.00")] });
        await loaded();
        // The price on the reservation, not today's price.
        expect(screen.getByText("₱35.00")).toBeTruthy();

        fireEvent.click(button("Add Extra Print"));

        await waitFor(() =>
            expect(onChanged).toHaveBeenCalledWith(reservation),
        );
        expect(actionMocks.setReservationAddonAction).toHaveBeenCalledWith(id, {
            addonId: printId,
            quantity: 3,
        });
    });

    it("allows only one of an add-on that takes no quantity", async () => {
        show({ addOns: [line(usbId, "USB", 1, "100.00")] });
        await loaded();

        expect(button("Add USB").disabled).toBe(true);
    });

    it("lets an add-on no longer offered only be taken off", async () => {
        show({ addOns: [line(frameId, "Old Frame", 1, "90.00")] });
        await loaded();

        expect(button("Add Old Frame").disabled).toBe(true);
        fireEvent.click(button("Remove Old Frame"));

        await waitFor(() =>
            expect(
                actionMocks.setReservationAddonAction,
            ).toHaveBeenCalledWith(id, { addonId: frameId, quantity: 0 }),
        );
    });

    it("takes nothing off a completed session, and Go back adds nothing", async () => {
        show({
            status: "completed",
            addOns: [line(printId, "Extra Print", 1, "40.00")],
        });
        await loaded();
        expect(button("Remove Extra Print").disabled).toBe(true);

        fireEvent.click(button("Add Extra Print"));
        expect(screen.getByRole("dialog").textContent).toContain(
            "Add Extra Print for ₱40.00?",
        );
        fireEvent.click(button("Go back"));

        expect(button("Add Extra Print")).toBeTruthy();
        expect(actionMocks.setReservationAddonAction).not.toHaveBeenCalled();
    });

    it("bills an add-on on a completed session once it is confirmed", async () => {
        show({
            status: "completed",
            addOns: [line(printId, "Extra Print", 1, "40.00")],
        });
        await loaded();
        fireEvent.click(button("Add Extra Print"));
        fireEvent.click(button("Add to bill"));

        await waitFor(() =>
            expect(onChanged).toHaveBeenCalledWith(reservation),
        );
        expect(actionMocks.setReservationAddonAction).toHaveBeenCalledWith(id, {
            addonId: printId,
            quantity: 2,
        });
    });

    it("shows why a change was refused and stays open", async () => {
        actionMocks.setReservationAddonAction.mockResolvedValue({
            success: false,
            code: "CONFLICT",
            error: "Add-ons cannot change on a cancelled or no-show reservation.",
        });
        show();
        await loaded();
        fireEvent.click(button("Add Extra Print"));

        expect((await screen.findByRole("alert")).textContent).toBe(
            "Add-ons cannot change on a cancelled or no-show reservation.",
        );
        expect(screen.getByRole("dialog")).toBeTruthy();
        expect(onChanged).not.toHaveBeenCalled();
        expect(onClose).not.toHaveBeenCalled();
    });

    it("shows why the add-ons could not be loaded", async () => {
        actionMocks.getBookingOptionsAction.mockResolvedValue({
            success: false,
            code: "FORBIDDEN",
            error: "Your account is not active.",
        });
        show();

        expect(
            await screen.findByText("Your account is not active."),
        ).toBeTruthy();
    });

    it("closes on Done", async () => {
        show();
        await loaded();
        fireEvent.click(button("Done"));

        expect(onClose).toHaveBeenCalled();
    });
});
