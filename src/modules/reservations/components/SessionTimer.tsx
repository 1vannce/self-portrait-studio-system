"use client";

import { peso, toCentavos } from "@/components/types/currency.types";
import { formatTime } from "@/lib/format";
import { useNow } from "@/lib/use-now";
import type { ReservationReadDTO } from "@/schemas";

import { overtimeAt } from "../reservation.rules";

type SessionTimerProps = {
    reservation: ReservationReadDTO & { startedAt: Date };
};

/** Seconds as "4:05". */
function clock(seconds: number): string {
    const minutes = Math.floor(seconds / 60);
    return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}

/** Counts down the package length, then counts the time past it. */
export default function SessionTimer({ reservation }: SessionTimerProps) {
    const now = useNow(1000);
    const elapsed = Math.max(
        0,
        Math.floor((now.getTime() - reservation.startedAt.getTime()) / 1000),
    );
    const left = reservation.sessionMin * 60 - elapsed;
    const overtime = overtimeAt(reservation, now);

    let className = "timer-card";
    let time = clock(Math.max(0, left));
    let label = "left in the session";
    let note = `Started at ${formatTime(reservation.startedAt)}, ${reservation.sessionMin} minutes`;
    if (left < 0) {
        className = "timer-card over";
        time = clock(-left);
        label = "past the session length";
        note = `${peso(toCentavos(reservation.overtimeRate))} for every full ${reservation.overtimeIntervalMin} minutes. Overtime so far: ${peso(toCentavos(overtime.charge))}`;
    }

    return (
        <div className={className} role="timer">
            <strong>{time}</strong>
            <span>{label}</span>
            <small>{note}</small>
        </div>
    );
}
