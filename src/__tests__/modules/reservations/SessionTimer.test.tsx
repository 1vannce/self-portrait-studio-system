import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import SessionTimer from "@/modules/reservations/components/SessionTimer";
import type { ReservationReadDTO } from "@/schemas";

const id = "550e8400-e29b-41d4-a716-446655440000";
const startedAt = new Date("2026-12-22T10:00:00+08:00");
const reservation: ReservationReadDTO & { startedAt: Date } = {
    id,
    code: "RES-ABC234",
    customerId: id,
    customerName: "Ana Reyes",
    packageId: id,
    packageName: "Solo/Duo",
    scheduledAt: startedAt,
    pax: 2,
    pets: 0,
    occasion: null,
    backdrop: "brown",
    status: "in_session",
    packagePrice: "500.00",
    sessionMin: 15,
    overtimeIntervalMin: 15,
    overtimeRate: "150.00",
    startedAt,
    endedAt: null,
    overtimeCharge: "0.00",
    createdAt: startedAt,
    updatedAt: startedAt,
    addOns: [],
    payments: [],
};

function showAt(time: string) {
    vi.setSystemTime(new Date(`2026-12-22T${time}+08:00`));
    render(<SessionTimer reservation={reservation} />);
    return screen.getByRole("timer");
}

describe("SessionTimer", () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });
    afterEach(() => {
        vi.useRealTimers();
    });

    it("counts down the package length", () => {
        const timer = showAt("10:05:00");

        expect(timer.textContent).toContain("10:00left in the session");
        expect(timer.textContent).toMatch(/Started at 10:00.*, 15 minutes/);

        act(() => {
            vi.advanceTimersByTime(1000);
        });
        expect(timer.textContent).toContain("9:59left in the session");
    });

    it("is not yet over at the exact end of the package length", () => {
        const timer = showAt("10:15:00");

        expect(timer.textContent).toContain("0:00left in the session");
        expect(timer.className).toBe("timer-card");
    });

    it("counts past the end, with no charge before a full interval", () => {
        const timer = showAt("10:16:05");

        expect(timer.textContent).toContain("1:05past the session length");
        expect(timer.textContent).toContain(
            "₱150.00 for every full 15 minutes. Overtime so far: ₱0.00",
        );
        expect(timer.className).toBe("timer-card over");
    });

    it("adds the overtime rate once a full interval has passed", () => {
        const timer = showAt("10:29:59");
        expect(timer.textContent).toContain("Overtime so far: ₱0.00");

        act(() => {
            vi.advanceTimersByTime(1000);
        });
        expect(timer.textContent).toContain("15:00past the session length");
        expect(timer.textContent).toContain("Overtime so far: ₱150.00");
    });
});
