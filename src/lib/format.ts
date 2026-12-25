import type { Status } from "@/components/types/status.types";
import type { Reservation } from "@/components/types/reservation.types";
import { toStudioInstant } from "@/db/studio-schedule";

const timeFormatter = new Intl.DateTimeFormat("en-PH", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Manila",
});

const dateFormatter = new Intl.DateTimeFormat("en-PH", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "Asia/Manila",
});

const dateTimeFormatter = new Intl.DateTimeFormat("en-PH", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Manila",
});

const studioDateFormatter = new Intl.DateTimeFormat("en-PH", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "Asia/Manila",
});

const statusLabels: Record<Reservation["status"], Status> = {
    confirmed: "Confirmed",
    checked_in: "Checked in",
    in_session: "In session",
    completed: "Completed",
    cancelled: "Cancelled",
    no_show: "No-show",
};

export function statusLabel(status: Reservation["status"]): Status {
    return statusLabels[status];
}

/** Formats a decimal money string, dropping ".00" when there are no centavos. */
export function formatPesoAmount(value: string): string {
    const trimmed = value.trim();
    const [wholePart, fractionPart = ""] = trimmed.split(".");
    const whole = Number(wholePart);
    let wholeLabel = wholePart;

    if (Number.isFinite(whole)) {
        wholeLabel = whole.toLocaleString("en-PH");
    }

    const fraction = fractionPart.padEnd(2, "0").slice(0, 2);

    if (fraction === "00") {
        return `₱${wholeLabel}`;
    }

    return `₱${wholeLabel}.${fraction}`;
}

export function formatTime(value: Date): string {
    return timeFormatter.format(value);
}

export function formatDateTime(value: Date): string {
    return dateTimeFormatter.format(value);
}

/** A studio date ("YYYY-MM-DD") with its weekday and year. */
export function formatStudioDate(date: string): string {
    return studioDateFormatter.format(toStudioInstant(date, "12:00"));
}

export function formatHeaderDate(value: Date): string {
    const datePart = dateFormatter.format(value);
    const timePart = timeFormatter.format(value);
    return `${datePart}, ${timePart}`;
}

export function initialsOf(fullName: string): string {
    return fullName
        .split(" ")
        .map((part) => part[0])
        .join("");
}

export function isDimmedStatus(status: Reservation["status"]): boolean {
    if (status === "cancelled" || status === "no_show") {
        return true;
    }

    return false;
}

/** Who is coming, such as "2 people and 1 pet". */
export function groupText(reservation: Pick<Reservation, "pax" | "pets">): string {
    let people = `${reservation.pax} people`;
    if (reservation.pax === 1) {
        people = "1 person";
    }
    if (reservation.pets === 0) {
        return people;
    }
    if (reservation.pets === 1) {
        return `${people} and 1 pet`;
    }
    return `${people} and ${reservation.pets} pets`;
}
