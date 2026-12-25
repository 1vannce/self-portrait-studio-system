"use client";

import { useEffect, useState } from "react";

import type { DayAvailability } from "@/db/studio-schedule";
import type { CreateStaffReservationDTO } from "@/schemas";

import { getStartTimesAction } from "../reservation.actions";

type StartTimePickerProps = {
    kind: CreateStaffReservationDTO["kind"];
    date: string;
    value: string | null;
    disabled: boolean;
    /** Change this to load the open hours again. */
    reloads: number;
    onChange: (startTime: string) => void;
};

type LoadState = {
    date: string;
    day: DayAvailability | null;
    error: string | null;
};

/** "13:00" as "1 PM". */
export function hourLabel(startTime: string): string {
    const hour = Number(startTime.slice(0, 2));
    if (hour < 12) {
        return `${hour} AM`;
    }
    if (hour === 12) {
        return "12 PM";
    }
    return `${hour - 12} PM`;
}

/** The studio's hours on one date. Only open ones can be picked. */
export default function StartTimePicker({
    kind,
    date,
    value,
    disabled,
    reloads,
    onChange,
}: StartTimePickerProps) {
    const [state, setState] = useState<LoadState | null>(null);
    const [retries, setRetries] = useState(0);

    useEffect(() => {
        let active = true;

        async function load() {
            let next: LoadState = {
                date,
                day: null,
                error: "Unable to load start times.",
            };
            try {
                const result = await getStartTimesAction(kind, date);
                if (result.success) {
                    next = { date, day: result.data, error: null };
                } else {
                    next = { date, day: null, error: result.error };
                }
            } catch {
                // `next` already holds the message to show.
            }
            if (active) {
                setState(next);
            }
        }

        if (date) {
            void load();
        }
        return () => {
            active = false;
        };
    }, [date, kind, reloads, retries]);

    function retry() {
        // Clearing the failed result shows the loading line again.
        setState(null);
        setRetries((count) => count + 1);
    }

    if (!date) {
        return <p className="field-hint">Pick a date first.</p>;
    }
    if (!state || state.date !== date) {
        return <p className="field-hint">Loading start times…</p>;
    }
    if (!state.day) {
        return (
            <div>
                <p className="field-error" role="alert">
                    {state.error}
                </p>
                <button
                    type="button"
                    className="button secondary"
                    disabled={disabled}
                    onClick={retry}
                >
                    Try again
                </button>
            </div>
        );
    }
    if (state.day.isBlocked) {
        return <p className="field-hint">The studio is closed on this date.</p>;
    }
    if (!state.day.startTimes.some((slot) => slot.status === "open")) {
        return <p className="field-hint">No open hours left on this date.</p>;
    }

    return (
        <div className="time-grid" role="group" aria-label="Start time">
            {state.day.startTimes.map((slot) => {
                const isSelected = value === slot.startTime;
                let className = "";
                if (isSelected) {
                    className = "selected";
                }
                return (
                    <button
                        key={slot.startTime}
                        type="button"
                        className={className}
                        aria-pressed={isSelected}
                        disabled={disabled || slot.status !== "open"}
                        onClick={() => onChange(slot.startTime)}
                    >
                        {hourLabel(slot.startTime)}
                    </button>
                );
            })}
        </div>
    );
}
