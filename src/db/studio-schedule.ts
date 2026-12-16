/**
 * OH MEDIA scheduling rules: operating hours, time slots, back-to-back
 * extensions, the late-arrival grace period, and the short-notice rule.
 *
 * Dates are "YYYY-MM-DD" and times are "HH:MM" or "HH:MM:SS", in studio local
 * time (Asia/Manila). These rules support the reservation scheduling fields
 * (`scheduled_at`, `session_min`, and `overtime_interval_min`).
 */

/** Scheduling configuration kept alongside the rules that use it. */
export const STUDIO_SCHEDULE_CONFIG = {
    /** Open every day, Monday to Sunday. Times are studio local time (Asia/Manila). */
    operatingHours: { openTime: "08:00", closeTime: "18:00" },
    gracePeriodMinutes: 10,
    /** Notice given less than this many working days before the slot is short notice. */
    advanceNoticeWorkingDays: 3,
    /**
     * Reservations start on the hour and each holds one hour, which covers the
     * session and the photo selection.
     */
    bookingIntervalMinutes: 60,
    /**
     * No reservation starts during the lunch break. Assumed to be 12:00 to
     * 1:00 PM every day until the studio confirms the time.
     */
    lunchBreak: { startTime: "12:00", endTime: "13:00" },
    /** Studio local time is Asia/Manila, UTC+8 all year (no daylight saving). */
    utcOffsetMinutes: 8 * 60,
} as const;

export type SlotTimes = { date: string; startTime: string; endTime: string };

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)(:([0-5]\d))?$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Seconds after midnight for "HH:MM" or "HH:MM:SS". */
export function toSeconds(time: string): number {
    const match = TIME_PATTERN.exec(time);
    if (!match) {
        throw new RangeError(`Invalid time: ${time}`);
    }
    return (
        Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[4] ?? 0)
    );
}

/** Whole minutes after midnight for "HH:MM" or "HH:MM:SS". */
export function toMinutes(time: string): number {
    return Math.floor(toSeconds(time) / 60);
}

function toTime(minutes: number): string {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

function parseDate(date: string): Date {
    if (!DATE_PATTERN.test(date)) {
        throw new RangeError(`Invalid date: ${date}`);
    }
    const parsed = new Date(`${date}T00:00:00Z`);
    if (
        Number.isNaN(parsed.getTime()) ||
        parsed.toISOString().slice(0, 10) !== date
    ) {
        throw new RangeError(`Invalid date: ${date}`);
    }
    return parsed;
}

function formatDate(date: Date): string {
    return date.toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------
// Operating hours (Monday to Sunday, 8 am to 6 pm)
// ---------------------------------------------------------------------------

/** True when the slot starts and ends inside operating hours. The studio is open every day. */
export function isWithinOperatingHours(
    slot: Pick<SlotTimes, "startTime" | "endTime">,
): boolean {
    const open = toSeconds(STUDIO_SCHEDULE_CONFIG.operatingHours.openTime);
    const close = toSeconds(STUDIO_SCHEDULE_CONFIG.operatingHours.closeTime);
    const start = toSeconds(slot.startTime);
    const end = toSeconds(slot.endTime);
    return start >= open && end <= close && end > start;
}

/** Builds back-to-back slots of `slotMinutes` that fill one day's operating hours. */
export function generateDaySlots(
    date: string,
    slotMinutes: number,
): SlotTimes[] {
    parseDate(date);
    if (!Number.isInteger(slotMinutes) || slotMinutes <= 0) {
        throw new RangeError(`Invalid slot length: ${slotMinutes}`);
    }
    const open = toMinutes(STUDIO_SCHEDULE_CONFIG.operatingHours.openTime);
    const close = toMinutes(STUDIO_SCHEDULE_CONFIG.operatingHours.closeTime);
    const slots: SlotTimes[] = [];
    for (let start = open; start + slotMinutes <= close; start += slotMinutes) {
        slots.push({
            date,
            startTime: toTime(start),
            endTime: toTime(start + slotMinutes),
        });
    }
    return slots;
}

// ---------------------------------------------------------------------------
// Booking start times (on the hour, minus lunch, blocked dates, and held hours)
//
// Each reservation holds one booking interval. An extension is a second
// reservation in the next hour, so it holds its own interval. Overtime past
// the hour is not modelled here.
// ---------------------------------------------------------------------------

/** Whether a customer can still pick a start time. */
export type StartTimeStatus = "open" | "booked" | "past";

export type StartTimeAvailability = {
    /** Studio local time, "HH:MM". */
    startTime: string;
    /** The same moment as an instant, ready for `reservations.scheduled_at`. */
    scheduledAt: Date;
    status: StartTimeStatus;
};

export type DayAvailability = {
    date: string;
    /** A blocked date, such as a public holiday or a team event. It lists no start times. */
    isBlocked: boolean;
    startTimes: StartTimeAvailability[];
};

const MINUTE_MS = 60 * 1000;

/** The instant at which a studio local date and time happens. */
export function toStudioInstant(date: string, time: string): Date {
    const midnightUtc = parseDate(date).getTime();
    return new Date(
        midnightUtc +
            toSeconds(time) * 1000 -
            STUDIO_SCHEDULE_CONFIG.utcOffsetMinutes * MINUTE_MS,
    );
}

/** The studio local date ("YYYY-MM-DD") of an instant. */
export function toStudioDate(instant: Date): string {
    return formatDate(
        new Date(
            instant.getTime() +
                STUDIO_SCHEDULE_CONFIG.utcOffsetMinutes * MINUTE_MS,
        ),
    );
}

/** The first instant of a studio local day and the first instant of the next one. */
export function studioDayBounds(date: string): { start: Date; end: Date } {
    const start = toStudioInstant(date, "00:00");
    return { start, end: new Date(start.getTime() + 24 * 60 * MINUTE_MS) };
}

/**
 * Hourly start times from opening to the last hour that ends by closing
 * (8:00 AM to 5:00 PM), without any hour that overlaps the lunch break.
 */
export function listBookingStartTimes(): string[] {
    const { operatingHours, bookingIntervalMinutes, lunchBreak } =
        STUDIO_SCHEDULE_CONFIG;
    const open = toMinutes(operatingHours.openTime);
    const close = toMinutes(operatingHours.closeTime);
    const lunchStart = toMinutes(lunchBreak.startTime);
    const lunchEnd = toMinutes(lunchBreak.endTime);
    const startTimes: string[] = [];
    for (
        let start = open;
        start + bookingIntervalMinutes <= close;
        start += bookingIntervalMinutes
    ) {
        const end = start + bookingIntervalMinutes;
        if (start < lunchEnd && end > lunchStart) {
            continue;
        }
        startTimes.push(toTime(start));
    }
    return startTimes;
}

/**
 * The start times of one studio day and whether each can be booked.
 *
 * `heldStarts` are the `scheduled_at` values of reservations that still hold
 * their time slot (not cancelled or no-show). Each holds one booking interval,
 * so a reservation at 10:20 also takes the 11:00 start. A start time at or
 * before `now` is past.
 */
export function getDayAvailability(input: {
    date: string;
    now: Date;
    isBlocked: boolean;
    heldStarts: Date[];
}): DayAvailability {
    parseDate(input.date);
    if (input.isBlocked) {
        return { date: input.date, isBlocked: true, startTimes: [] };
    }
    const intervalMs =
        STUDIO_SCHEDULE_CONFIG.bookingIntervalMinutes * MINUTE_MS;
    const startTimes = listBookingStartTimes().map(
        (startTime): StartTimeAvailability => {
            const scheduledAt = toStudioInstant(input.date, startTime);
            const start = scheduledAt.getTime();
            let status: StartTimeStatus = "open";
            if (start <= input.now.getTime()) {
                status = "past";
            } else if (
                input.heldStarts.some(
                    (held) =>
                        held.getTime() < start + intervalMs &&
                        start < held.getTime() + intervalMs,
                )
            ) {
                status = "booked";
            }
            return { startTime, scheduledAt, status };
        },
    );
    return { date: input.date, isBlocked: false, startTimes };
}

// ---------------------------------------------------------------------------
// Back-to-back slots (an extension books each slot as its own reservation)
// ---------------------------------------------------------------------------

/** True when the slots are on one day and each starts when the previous one ends. */
export function areBackToBack(slots: SlotTimes[]): boolean {
    if (slots.length === 0) {
        return false;
    }
    const sorted = [...slots].sort(
        (a, b) => toSeconds(a.startTime) - toSeconds(b.startTime),
    );
    return sorted.every((slot, index) => {
        if (slot.date !== sorted[0].date) {
            return false;
        }
        if (index === 0) {
            return true;
        }
        return (
            toSeconds(slot.startTime) === toSeconds(sorted[index - 1].endTime)
        );
    });
}

// ---------------------------------------------------------------------------
// Late arrival (10-minute grace period)
// ---------------------------------------------------------------------------

/**
 * True when the guest arrived more than the grace period after the slot
 * started, so the slot may be forfeited. `arrivalTime` is on the slot's date.
 */
export function isPastGracePeriod(
    slotStartTime: string,
    arrivalTime: string,
): boolean {
    return (
        toSeconds(arrivalTime) - toSeconds(slotStartTime) >
        STUDIO_SCHEDULE_CONFIG.gracePeriodMinutes * 60
    );
}

// ---------------------------------------------------------------------------
// Short notice (less than 3 working days)
// ---------------------------------------------------------------------------

/** Working days are Monday to Friday. Public holidays are not counted yet. */
function isWorkingDay(date: Date): boolean {
    const day = date.getUTCDay();
    return day !== 0 && day !== 6;
}

/** The last date notice can be given without counting as short notice. */
export function noticeDeadline(slotDate: string): string {
    const date = parseDate(slotDate);
    let remaining = STUDIO_SCHEDULE_CONFIG.advanceNoticeWorkingDays;
    while (remaining > 0) {
        date.setUTCDate(date.getUTCDate() - 1);
        if (isWorkingDay(date)) {
            remaining -= 1;
        }
    }
    return formatDate(date);
}

/**
 * True when a cancellation or reschedule notice came less than 3 working days
 * before the slot. The client then needs full advance payment for future slots.
 */
export function isShortNotice(noticeDate: string, slotDate: string): boolean {
    parseDate(noticeDate);
    return noticeDate > noticeDeadline(slotDate);
}
