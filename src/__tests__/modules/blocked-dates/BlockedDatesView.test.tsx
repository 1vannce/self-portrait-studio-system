import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const actionMocks = vi.hoisted(() => ({
    getBlockedDatesAction: vi.fn(),
    blockDateAction: vi.fn(),
    unblockDateAction: vi.fn(),
}));
const frontDesk = vi.hoisted(() => ({
    current: { role: "Admin", notify: vi.fn() },
}));

vi.mock("@/components/shell/useFrontDesk", () => ({
    useFrontDesk: () => frontDesk.current,
}));
vi.mock("@/modules/blocked-dates/blocked-dates.actions", () => actionMocks);

import BlockedDatesView from "@/modules/blocked-dates/components/BlockedDatesView";

const timestamp = new Date("2026-12-16T02:00:00Z");
const rizalDay = {
    id: "550e8400-e29b-41d4-a716-446655440000",
    date: "2099-12-30",
    reason: "Rizal Day",
    confirmedReservations: 0,
    createdAt: timestamp,
    updatedAt: timestamp,
};
const teamEvent = {
    ...rizalDay,
    id: "550e8400-e29b-41d4-a716-446655440001",
    date: "2099-12-31",
    reason: "Team event",
    confirmedReservations: 2,
};

describe("BlockedDatesView", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        frontDesk.current = { role: "Admin", notify: vi.fn() };
        actionMocks.getBlockedDatesAction.mockResolvedValue({
            success: true,
            data: [rizalDay],
        });
    });

    it("blocks a date and shows how many reservations still need moving", async () => {
        actionMocks.blockDateAction.mockResolvedValue({
            success: true,
            data: teamEvent,
        });
        render(<BlockedDatesView />);
        await screen.findByText("Rizal Day");
        actionMocks.getBlockedDatesAction.mockResolvedValue({
            success: true,
            data: [rizalDay, teamEvent],
        });

        fireEvent.click(screen.getByRole("button", { name: "Block a date" }));
        fireEvent.change(screen.getByLabelText("Date"), {
            target: { value: teamEvent.date },
        });
        fireEvent.change(screen.getByLabelText("Reason"), {
            target: { value: teamEvent.reason },
        });
        fireEvent.click(screen.getByRole("button", { name: "Block date" }));

        expect(await screen.findByText("2 to move")).toBeTruthy();
        expect(actionMocks.blockDateAction).toHaveBeenCalledWith({
            date: teamEvent.date,
            reason: teamEvent.reason,
        });
        expect(screen.queryByRole("dialog")).toBeNull();
        expect(frontDesk.current.notify).toHaveBeenCalledWith(
            expect.stringContaining("is blocked"),
        );
    });

    it("keeps the dialog open and reloads when the date is already blocked", async () => {
        actionMocks.blockDateAction.mockResolvedValue({
            success: false,
            code: "CONFLICT",
            error: "That date is already blocked.",
        });
        render(<BlockedDatesView />);
        await screen.findByText("Rizal Day");

        fireEvent.click(screen.getByRole("button", { name: "Block a date" }));
        fireEvent.click(screen.getByRole("button", { name: "Block date" }));
        expect(await screen.findByText("Pick a date.")).toBeTruthy();
        expect(actionMocks.blockDateAction).not.toHaveBeenCalled();

        fireEvent.change(screen.getByLabelText("Date"), {
            target: { value: rizalDay.date },
        });
        fireEvent.click(screen.getByRole("button", { name: "Block date" }));
        expect(
            await screen.findByText("That date is already blocked."),
        ).toBeTruthy();
        expect(screen.getByRole("dialog")).toBeTruthy();
        await waitFor(() =>
            expect(actionMocks.getBlockedDatesAction).toHaveBeenCalledTimes(2),
        );
    });

    it("asks before it unblocks a date", async () => {
        actionMocks.unblockDateAction.mockResolvedValue({
            success: true,
            data: rizalDay,
        });
        render(<BlockedDatesView />);
        await screen.findByText("Rizal Day");
        actionMocks.getBlockedDatesAction.mockResolvedValue({
            success: true,
            data: [],
        });

        fireEvent.click(screen.getByRole("button", { name: /^Unblock / }));
        expect(actionMocks.unblockDateAction).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole("button", { name: "Unblock date" }));

        expect(
            await screen.findByText("No blocked dates coming up"),
        ).toBeTruthy();
        expect(actionMocks.unblockDateAction).toHaveBeenCalledWith(rizalDay.id);
    });

    it("shows a load error and loads again on retry", async () => {
        actionMocks.getBlockedDatesAction.mockResolvedValueOnce({
            success: false,
            code: "UNKNOWN",
            error: "Unable to load blocked dates. Please try again.",
        });
        render(<BlockedDatesView />);

        fireEvent.click(
            await screen.findByRole("button", { name: "Try again" }),
        );
        expect(await screen.findByText("Rizal Day")).toBeTruthy();
    });

    it("renders nothing and loads nothing for staff", async () => {
        frontDesk.current = { role: "Staff", notify: vi.fn() };
        const { container } = render(<BlockedDatesView />);

        await waitFor(() => expect(container.innerHTML).toBe(""));
        expect(actionMocks.getBlockedDatesAction).not.toHaveBeenCalled();
    });
});
