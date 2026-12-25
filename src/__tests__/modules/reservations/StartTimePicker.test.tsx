import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const getStartTimesAction = vi.hoisted(() => vi.fn());

vi.mock("@/modules/reservations/reservation.actions", () => ({
    getStartTimesAction,
}));

import StartTimePicker from "@/modules/reservations/components/StartTimePicker";

const date = "2026-12-22";
const onChange = vi.fn();

function day(
    statuses: Record<string, "open" | "booked" | "past">,
    isBlocked = false,
) {
    return {
        success: true,
        data: {
            date,
            isBlocked,
            startTimes: Object.entries(statuses).map(([startTime, status]) => ({
                startTime,
                status,
                scheduledAt: new Date(`${date}T${startTime}:00+08:00`),
            })),
        },
    };
}

function picker(changes: { date?: string; reloads?: number } = {}) {
    return (
        <StartTimePicker
            kind="scheduled"
            date={date}
            value={null}
            disabled={false}
            reloads={0}
            onChange={onChange}
            {...changes}
        />
    );
}

function time(name: string) {
    return screen.getByRole("button", { name }) as HTMLButtonElement;
}

describe("StartTimePicker", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("lets only open hours be picked", async () => {
        getStartTimesAction.mockResolvedValue(
            day({ "09:00": "past", "13:00": "booked", "14:00": "open" }),
        );
        render(picker());
        await screen.findByRole("group", { name: "Start time" });
        expect(getStartTimesAction).toHaveBeenCalledWith("scheduled", date);

        expect(time("9 AM").disabled).toBe(true);
        expect(time("1 PM").disabled).toBe(true);
        fireEvent.click(time("1 PM"));
        expect(onChange).not.toHaveBeenCalled();

        fireEvent.click(time("2 PM"));
        expect(onChange).toHaveBeenCalledWith("14:00");
    });

    it("offers no hours on a blocked date", async () => {
        getStartTimesAction.mockResolvedValue(day({}, true));
        render(picker());

        expect(
            await screen.findByText("The studio is closed on this date."),
        ).toBeTruthy();
        expect(screen.queryByRole("button")).toBeNull();
    });

    it("says when every hour is taken or past", async () => {
        getStartTimesAction.mockResolvedValue(
            day({ "09:00": "past", "10:00": "booked" }),
        );
        render(picker());

        expect(
            await screen.findByText("No open hours left on this date."),
        ).toBeTruthy();
        expect(screen.queryByRole("button")).toBeNull();
    });

    it("shows why the hours could not be loaded", async () => {
        getStartTimesAction.mockResolvedValue({
            success: false,
            code: "FORBIDDEN",
            error: "Your account is not active.",
        });
        render(picker());

        expect(
            await screen.findByText("Your account is not active."),
        ).toBeTruthy();
    });

    it("says so when the server cannot be reached", async () => {
        getStartTimesAction.mockRejectedValue(new Error("offline"));
        render(picker());

        expect(
            await screen.findByText(
                "Unable to load start times. Pick the date again.",
            ),
        ).toBeTruthy();
    });

    it("asks for a date before loading anything", () => {
        render(picker({ date: "" }));

        expect(screen.getByText("Pick a date first.")).toBeTruthy();
        expect(getStartTimesAction).not.toHaveBeenCalled();
    });

    it("hides the old date's hours while the new date loads", async () => {
        getStartTimesAction.mockResolvedValueOnce(day({ "14:00": "open" }));
        const view = render(picker());
        await screen.findByRole("button", { name: "2 PM" });

        getStartTimesAction.mockReturnValueOnce(new Promise(() => {}));
        view.rerender(picker({ date: "2026-12-23" }));

        expect(screen.getByText("Loading start times…")).toBeTruthy();
        expect(screen.queryByRole("button", { name: "2 PM" })).toBeNull();
    });

    it("loads the hours again when asked to", async () => {
        getStartTimesAction.mockResolvedValueOnce(day({ "14:00": "open" }));
        const view = render(picker());
        await screen.findByRole("button", { name: "2 PM" });

        getStartTimesAction.mockResolvedValueOnce(
            day({ "14:00": "booked", "15:00": "open" }),
        );
        view.rerender(picker({ reloads: 1 }));

        await screen.findByRole("button", { name: "3 PM" });
        expect(time("2 PM").disabled).toBe(true);
    });
});
