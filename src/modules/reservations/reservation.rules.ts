/**
 * Reservation lifecycle and overtime rules. Pure functions, no database, so
 * the front desk screens and the server share them. The server always decides.
 */
import {
    STUDIO_SCHEDULE_CONFIG,
    toStudioDate,
    toStudioInstant,
} from "@/db/studio-schedule";
import type { ResponseReservationDTO } from "@/schemas";

import { formatCents, toCents } from "../booking/booking.rules";

type Status = ResponseReservationDTO["status"];

export const RESERVATION_STEPS = [
    "check_in",
    "start_session",
    "complete_session",
    "cancel",
    "mark_no_show",
] as const;

export type ReservationStep = (typeof RESERVATION_STEPS)[number];

/** Which statuses each step starts from, and the status it leads to. */
const stepRules: Record<ReservationStep, { from: Status[]; to: Status }> = {
    check_in: { from: ["confirmed"], to: "checked_in" },
    start_session: { from: ["checked_in"], to: "in_session" },
    complete_session: { from: ["in_session"], to: "completed" },
    // A walk-in starts as checked in, so one added by mistake can be cancelled.
    cancel: { from: ["confirmed", "checked_in"], to: "cancelled" },
    mark_no_show: { from: ["confirmed"], to: "no_show" },
};

const MINUTE_MS = 60 * 1000;

export function statusAfter(step: ReservationStep): Status {
    return stepRules[step].to;
}

type StepSubject = { status: Status; scheduledAt: Date };

/** Why a step is not allowed right now, or null when it is. */
export function stepProblem(
    step: ReservationStep,
    reservation: StepSubject,
    now: Date,
): string | null {
    if (!stepRules[step].from.includes(reservation.status)) {
        return "This reservation has already moved on. Reload to see its current status.";
    }
    if (
        step === "check_in" &&
        toStudioDate(reservation.scheduledAt) !== toStudioDate(now)
    ) {
        return "Customers can only be checked in on the day of their session.";
    }
    if (step === "mark_no_show" && !isPastGrace(reservation.scheduledAt, now)) {
        return `Wait until ${STUDIO_SCHEDULE_CONFIG.gracePeriodMinutes} minutes after the start time.`;
    }
    return null;
}

function isPastGrace(scheduledAt: Date, now: Date): boolean {
    const graceMs = STUDIO_SCHEDULE_CONFIG.gracePeriodMinutes * MINUTE_MS;
    return now.getTime() - scheduledAt.getTime() > graceMs;
}

const DAY_MS = 24 * 60 * MINUTE_MS;

/**
 * How many days, up to the last closing time, one run covers. Vercel can miss
 * a run, so the next one catches up. Older bookings are left alone, because a
 * no-show cannot be undone and staff may not have kept old bookings up to date.
 */
export const NO_SHOW_CATCH_UP_DAYS = 7;

/**
 * The start times the closing job covers, from `from` up to, not including,
 * `to`. `to` is the last closing time that has passed, so a run before closing
 * never touches today's bookings.
 */
export function closingNoShowWindow(now: Date): { from: Date; to: Date } {
    let to = toStudioInstant(
        toStudioDate(now),
        STUDIO_SCHEDULE_CONFIG.operatingHours.closeTime,
    );
    if (now.getTime() < to.getTime()) {
        to = new Date(to.getTime() - DAY_MS);
    }
    return {
        from: new Date(to.getTime() - NO_SHOW_CATCH_UP_DAYS * DAY_MS),
        to,
    };
}

export type SessionClock = {
    startedAt: Date;
    sessionMin: number;
    overtimeIntervalMin: number;
    overtimeRate: string;
};

export type Overtime = {
    /** Whole overtime intervals passed since the package length ended. */
    intervals: number;
    /** What those intervals cost, in pesos with two decimals. */
    charge: string;
};

/**
 * Overtime bills each full overtime interval past the package length, so a
 * session ended a minute late costs nothing extra.
 */
export function overtimeAt(clock: SessionClock, endedAt: Date): Overtime {
    const elapsedMs = endedAt.getTime() - clock.startedAt.getTime();
    const overMs = elapsedMs - clock.sessionMin * MINUTE_MS;
    const intervals = Math.max(
        0,
        Math.floor(overMs / (clock.overtimeIntervalMin * MINUTE_MS)),
    );
    return {
        intervals,
        charge: formatCents(intervals * toCents(clock.overtimeRate)),
    };
}

const addonStatuses: Status[] = [
    "confirmed",
    "checked_in",
    "in_session",
    "completed",
];

/** Why an add-on quantity cannot change, or null when it can. */
export function addonChangeProblem(change: {
    status: Status;
    previousQuantity: number;
    quantity: number;
    allowsQuantity: boolean;
}): string | null {
    if (!addonStatuses.includes(change.status)) {
        return "Add-ons cannot change on a cancelled or no-show reservation.";
    }
    if (
        change.status === "completed" &&
        change.quantity < change.previousQuantity
    ) {
        return "Add-ons cannot be taken off after the session is completed.";
    }
    if (change.quantity > 1 && !change.allowsQuantity) {
        return "Only one of this add-on can be added.";
    }
    return null;
}
