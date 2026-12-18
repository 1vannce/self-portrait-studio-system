import type {
    PortalPackage,
    PortalSchedule,
    SchedulePeriod,
} from "./portal.types";

/**
 * Schedule helpers use minutes from midnight (for example, 9:15 AM is 555).
 * Availability is injected through PortalSchedule so the fixture can later be
 * replaced with server-loaded slots without changing components.
 */
export function formatSlot(totalMinutes: number): string {
    const hour24 = Math.floor(totalMinutes / 60);
    const minute = totalMinutes % 60;
    let hour = hour24 % 12;
    if (hour === 0) {
        hour = 12;
    }
    let period = "PM";
    if (hour24 < 12) {
        period = "AM";
    }

    return `${hour}:${minute.toString().padStart(2, "0")} ${period}`;
}

export function parseSlot(value: string): number {
    const [clock, period] = value.split(" ");
    const [rawHour, minute] = clock.split(":").map(Number);
    let hour = rawHour % 12;
    if (period === "PM") {
        hour += 12;
    }

    return hour * 60 + minute;
}

export function getDateForDay(schedule: PortalSchedule, day: number): Date {
    return new Date(schedule.year, schedule.monthIndex, day);
}

export function formatBookingDate(
    schedule: PortalSchedule,
    day: number,
): string {
    return getDateForDay(schedule, day).toLocaleDateString("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
    });
}

export function formatDayAriaLabel(
    schedule: PortalSchedule,
    day: number,
    isFull: boolean,
): string {
    const date = getDateForDay(schedule, day);
    const dateLabel = date.toLocaleDateString("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
    });

    if (isFull) {
        return `${dateLabel}, fully booked`;
    }

    if (day < schedule.today) {
        return `${dateLabel}, unavailable`;
    }

    return dateLabel;
}

export function getBookedStarts(
    schedule: PortalSchedule,
    day: number,
): Set<number> {
    return new Set(schedule.bookedStartsByDay[day] ?? []);
}

export function getDay(schedule: PortalSchedule, day: number) {
    return schedule.days.find((item) => item.day === day);
}

export function isBlockOpen(
    schedule: PortalSchedule,
    pack: PortalPackage,
    selectedDay: number | null,
    start: number,
): boolean {
    if (selectedDay === null) {
        return false;
    }

    const day = getDay(schedule, selectedDay);
    if (!day || day.isFull) {
        return false;
    }

    if (start + pack.minutes > schedule.openingEnd) {
        return false;
    }

    const booked = getBookedStarts(schedule, selectedDay);
    for (
        let minute = start;
        minute < start + pack.minutes;
        minute += schedule.slotStepMinutes
    ) {
        if (booked.has(minute)) {
            return false;
        }
    }

    return true;
}

export function getTimeStarts(
    schedule: PortalSchedule,
    period: SchedulePeriod,
    sessionMinutes: number,
): number[] {
    let start = schedule.morningStart;
    let boundary = schedule.morningBoundary;

    if (period === "afternoon") {
        start = schedule.afternoonStart;
        boundary = schedule.openingEnd - sessionMinutes;
    }

    const values: number[] = [];
    for (
        let minute = start;
        minute <= boundary;
        minute += schedule.slotStepMinutes
    ) {
        values.push(minute);
    }

    return values;
}

/** An extension books the next start time, one slot step after the chosen one. */
export function getExtensionStart(
    schedule: PortalSchedule,
    time: string,
): number | null {
    if (!time) {
        return null;
    }

    return parseSlot(time) + schedule.slotStepMinutes;
}

export function canExtendSession(
    schedule: PortalSchedule,
    pack: PortalPackage,
    selectedDay: number | null,
    time: string,
): boolean {
    const extensionStart = getExtensionStart(schedule, time);
    if (extensionStart === null) {
        return false;
    }

    return isBlockOpen(schedule, pack, selectedDay, extensionStart);
}

/** The studio date ("YYYY-MM-DD") of a schedule day number. */
export function toStudioDateString(
    schedule: PortalSchedule,
    day: number,
): string {
    return new Date(Date.UTC(schedule.year, schedule.monthIndex, day))
        .toISOString()
        .slice(0, 10);
}

/** A slot label ("9:00 AM") as a 24-hour start time ("09:00"). */
export function toStartTime(label: string): string {
    const minutes = parseSlot(label);
    const hours = String(Math.floor(minutes / 60)).padStart(2, "0");
    return `${hours}:${String(minutes % 60).padStart(2, "0")}`;
}

export function getDefaultGuests(includedPax: number) {
    return {
        adults: includedPax,
        children: 0,
        toddlers: 0,
        pets: 0,
    };
}
