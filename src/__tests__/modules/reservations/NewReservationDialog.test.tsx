import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const actionMocks = vi.hoisted(() => ({
    createStaffReservationAction: vi.fn(),
    getBookingOptionsAction: vi.fn(),
    getStartTimesAction: vi.fn(),
}));

vi.mock("@/modules/reservations/reservation.actions", () => actionMocks);

import type { BookingMode } from "@/components/types/front-desk.types";
import NewReservationDialog from "@/modules/reservations/components/NewReservationDialog";

const soloId = "550e8400-e29b-41d4-a716-446655440001";
const squadId = "550e8400-e29b-41d4-a716-446655440002";
const personId = "550e8400-e29b-41d4-a716-446655440003";
const usbId = "550e8400-e29b-41d4-a716-446655440004";
const kidId = "550e8400-e29b-41d4-a716-446655440005";
const petId = "550e8400-e29b-41d4-a716-446655440006";

const options = {
    packages: [
        {
            id: soloId,
            name: "Solo/Duo",
            price: "500.00",
            sessionMin: 15,
            includedPax: 2,
            maxPax: 3,
        },
        {
            id: squadId,
            name: "Squad",
            price: "900.00",
            sessionMin: 30,
            includedPax: 4,
            maxPax: 8,
        },
    ],
    addons: [
        {
            id: personId,
            name: "Extra Person",
            price: "150.00",
            unit: "person",
            allowsQuantity: true,
        },
        {
            id: kidId,
            name: "Extra Kid",
            price: "80.00",
            unit: "kid",
            allowsQuantity: true,
        },
        {
            id: petId,
            name: "Extra Pet",
            price: "60.00",
            unit: "pet",
            allowsQuantity: true,
        },
        {
            id: usbId,
            name: "USB",
            price: "100.00",
            unit: "piece",
            allowsQuantity: false,
        },
    ],
};

const onClose = vi.fn();
const onCreated = vi.fn();

async function show(mode: BookingMode = "reservation") {
    render(
        <NewReservationDialog
            mode={mode}
            onClose={onClose}
            onCreated={onCreated}
        />,
    );
    await screen.findByRole("button", { name: /Solo\/Duo/ });
    await screen.findByRole("button", { name: "2 PM" });
}

function click(name: string | RegExp) {
    fireEvent.click(screen.getByRole("button", { name }));
}

function type(label: string, value: string) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function pressed(name: string | RegExp) {
    return screen.getByRole("button", { name }).getAttribute("aria-pressed");
}

function total() {
    return screen.getByText(/Total before overtime/).textContent;
}

describe("NewReservationDialog", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.useFakeTimers({
            now: new Date("2026-12-22T09:00:00+08:00"),
            shouldAdvanceTime: true,
        });
        actionMocks.getBookingOptionsAction.mockResolvedValue({
            success: true,
            data: options,
        });
        actionMocks.getStartTimesAction.mockImplementation(
            async (_kind: string, date: string) => ({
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
            }),
        );
        actionMocks.createStaffReservationAction.mockResolvedValue({
            success: true,
            data: { code: "RES-ABC234" },
        });
    });
    afterEach(() => {
        vi.useRealTimers();
    });

    it("sends everything the staff member filled in", async () => {
        await show();
        type("Customer name", "Ana Reyes");
        type("Email", "ana@example.com");
        type("Mobile (optional)", " 09171234567 ");
        type("Date", "2026-12-24");
        fireEvent.click(await screen.findByRole("button", { name: "2 PM" }));
        click("Add Adults");
        click("Add Adults");
        click("white");
        click("Add USB");
        type("Occasion (optional)", " Birthday ");
        // 500 for the package, one extra person, and the USB.
        expect(total()).toContain("₱750.00");

        click("Create reservation");

        await waitFor(() =>
            expect(onCreated).toHaveBeenCalledWith({ code: "RES-ABC234" }),
        );
        expect(actionMocks.createStaffReservationAction).toHaveBeenCalledWith({
            kind: "scheduled",
            packageId: soloId,
            date: "2026-12-24",
            startTime: "14:00",
            fullName: "Ana Reyes",
            email: "ana@example.com",
            mobile: "09171234567",
            guests: { adults: 3, children: 0, toddlers: 0, pets: 0 },
            backdrops: ["white"],
            occasion: "Birthday",
            addons: [{ addonId: usbId, quantity: 1 }],
        });
    });

    it("adds a walk-in for today, leaving out the blank fields", async () => {
        await show("walkin");
        expect(screen.queryByLabelText("Date")).toBeNull();
        type("Customer name", "Ben Cruz");
        type("Email", "ben@example.com");
        click(/Squad/);
        click("2 PM");
        click("Add walk-in");

        await waitFor(() => expect(onCreated).toHaveBeenCalled());
        expect(actionMocks.createStaffReservationAction).toHaveBeenCalledWith(
            expect.objectContaining({
                kind: "walk_in",
                packageId: squadId,
                date: "2026-12-22",
                mobile: undefined,
                occasion: null,
                addons: [],
            }),
        );
    });

    it("prices extra kids and pets into the total", async () => {
        await show();
        click("Remove Adults");
        click("Add Kids");
        click("Add Kids");
        click("Add Kids");
        click("Add Pets");
        click("Add Pets");
        click("Add Pets");

        // 500 for the package, one extra kid, and one pet past the free two.
        expect(total()).toContain("₱640.00");
    });

    it("does not save without a start time", async () => {
        await show();
        click("Create reservation");

        expect(screen.getByRole("alert").textContent).toBe(
            "Pick a start time.",
        );
        expect(actionMocks.createStaffReservationAction).not.toHaveBeenCalled();
    });

    it("does not save a group too big for the package", async () => {
        await show();
        click("2 PM");
        click("Add Adults");
        click("Add Adults");
        click("Add Adults");
        click("Create reservation");

        expect(
            screen.getAllByText("This package fits up to 3 people in the photo."),
        ).toHaveLength(2);
        expect(actionMocks.createStaffReservationAction).not.toHaveBeenCalled();
    });

    it("shows the server's field errors and keeps what was typed", async () => {
        actionMocks.createStaffReservationAction.mockResolvedValue({
            success: false,
            code: "VALIDATION_ERROR",
            error: "Check the highlighted fields.",
            fieldErrors: {
                fullName: ["Name is required."],
                email: ["Enter a valid email."],
            },
        });
        await show();
        type("Mobile (optional)", "09171234567");
        click("2 PM");
        click("Create reservation");

        expect(await screen.findByText("Name is required.")).toBeTruthy();
        expect(screen.getByText("Enter a valid email.")).toBeTruthy();
        expect(screen.getByText("Check the highlighted fields.")).toBeTruthy();
        expect(
            screen
                .getByLabelText("Customer name")
                .getAttribute("aria-invalid"),
        ).toBe("true");
        expect(
            (screen.getByLabelText("Mobile (optional)") as HTMLInputElement)
                .value,
        ).toBe("09171234567");
        expect(pressed("2 PM")).toBe("true");
        expect(onCreated).not.toHaveBeenCalled();
        expect(onClose).not.toHaveBeenCalled();
    });

    it("stays open on a taken time, clears it, and loads the hours again", async () => {
        actionMocks.createStaffReservationAction.mockResolvedValue({
            success: false,
            code: "CONFLICT",
            error: "That time was just taken.",
        });
        await show();
        click("2 PM");
        click("Create reservation");

        expect(
            await screen.findByText("That time was just taken."),
        ).toBeTruthy();
        await waitFor(() =>
            expect(actionMocks.getStartTimesAction).toHaveBeenCalledTimes(2),
        );
        expect(pressed("2 PM")).toBe("false");
        expect(onCreated).not.toHaveBeenCalled();
        expect(onClose).not.toHaveBeenCalled();
    });

    it("cannot save when the packages fail to load", async () => {
        actionMocks.getBookingOptionsAction.mockResolvedValue({
            success: false,
            code: "FORBIDDEN",
            error: "Your account is not active.",
        });
        render(
            <NewReservationDialog
                mode="reservation"
                onClose={onClose}
                onCreated={onCreated}
            />,
        );

        expect(
            await screen.findByText("Your account is not active."),
        ).toBeTruthy();
        expect(
            (
                screen.getByRole("button", {
                    name: "Create reservation",
                }) as HTMLButtonElement
            ).disabled,
        ).toBe(true);
    });
});
