import { describe, expect, it } from "vitest";

import {
    addonChangeProblem,
    closingNoShowWindow,
    overtimeAt,
    RESERVATION_STEPS,
    stepProblem,
} from "@/modules/reservations/reservation.rules";
import type { ResponseReservationDTO } from "@/schemas";

type Status = ResponseReservationDTO["status"];

const scheduledAt = new Date("2026-12-22T10:00:00+08:00");
const at = (time: string) => new Date(`2026-12-22T${time}:00+08:00`);

describe("stepProblem", () => {
    const allowed: Record<(typeof RESERVATION_STEPS)[number], Status[]> = {
        check_in: ["confirmed"],
        start_session: ["checked_in"],
        complete_session: ["in_session"],
        cancel: ["confirmed", "checked_in"],
        mark_no_show: ["confirmed"],
    };
    const statuses: Status[] = [
        "confirmed",
        "checked_in",
        "in_session",
        "completed",
        "cancelled",
        "no_show",
    ];

    it.each(RESERVATION_STEPS)("allows %s only from its own statuses", (step) => {
        const open = statuses.filter(
            (status) =>
                stepProblem(step, { status, scheduledAt }, at("10:30")) === null,
        );
        expect(open).toEqual(allowed[step]);
    });

    it("checks customers in only on the studio day of the session", () => {
        const reservation = { status: "confirmed" as const, scheduledAt };
        expect(stepProblem("check_in", reservation, at("00:01"))).toBeNull();
        expect(
            stepProblem(
                "check_in",
                reservation,
                new Date("2026-12-21T23:59:00+08:00"),
            ),
        ).toContain("day of their session");
    });

    it("waits out the grace period before a no-show", () => {
        const reservation = { status: "confirmed" as const, scheduledAt };
        expect(stepProblem("mark_no_show", reservation, at("10:10"))).toContain(
            "10 minutes",
        );
        expect(stepProblem("mark_no_show", reservation, at("10:11"))).toBeNull();
    });
});

describe("overtimeAt", () => {
    const clock = {
        startedAt: at("10:00"),
        sessionMin: 15,
        overtimeIntervalMin: 15,
        overtimeRate: "150.50",
    };

    it.each([
        ["10:05", 0, "0.00"],
        ["10:15", 0, "0.00"],
        ["10:29", 0, "0.00"],
        ["10:30", 1, "150.50"],
        ["10:44", 1, "150.50"],
        ["11:00", 3, "451.50"],
    ])("at %s bills %i full intervals", (time, intervals, charge) => {
        expect(overtimeAt(clock, at(time))).toEqual({ intervals, charge });
    });
});

describe("addonChangeProblem", () => {
    const change = {
        status: "in_session" as Status,
        previousQuantity: 1,
        quantity: 2,
        allowsQuantity: true,
    };

    it("allows changes until the session is completed, then only additions", () => {
        expect(addonChangeProblem(change)).toBeNull();
        expect(addonChangeProblem({ ...change, quantity: 0 })).toBeNull();
        expect(
            addonChangeProblem({ ...change, status: "completed" }),
        ).toBeNull();
        expect(
            addonChangeProblem({ ...change, status: "completed", quantity: 0 }),
        ).toContain("cannot be taken off");
        expect(
            addonChangeProblem({ ...change, status: "cancelled" }),
        ).toContain("cancelled");
    });

    it("keeps single add-ons at one", () => {
        expect(
            addonChangeProblem({ ...change, allowsQuantity: false }),
        ).toContain("Only one");
    });
});

describe("closingNoShowWindow", () => {
    const range = (from: string, to: string) => ({
        from: new Date(`${from}T18:00:00+08:00`),
        to: new Date(`${to}T18:00:00+08:00`),
    });

    it("covers the last 7 days once the studio has closed", () => {
        expect(closingNoShowWindow(at("18:00"))).toEqual(
            range("2026-12-15", "2026-12-22"),
        );
    });

    it("stops at yesterday's closing time while the studio is open", () => {
        expect(closingNoShowWindow(at("17:59"))).toEqual(
            range("2026-12-14", "2026-12-21"),
        );
    });

    it("uses the studio day, not the UTC day, just after midnight", () => {
        expect(closingNoShowWindow(at("00:30"))).toEqual(
            range("2026-12-14", "2026-12-21"),
        );
    });
});
