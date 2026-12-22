"use client";

import { Check } from "lucide-react";
import { useMemo } from "react";

import { formatSlot, getTimeStarts, isBlockOpen } from "../../portal.schedule";
import type {
    PortalPackage,
    PortalSchedule,
    SchedulePeriod,
} from "../../portal.types";
import { cx } from "../../portal.utils";
import styles from "../../portal.module.css";

type TimeSlotGridProps = {
    schedule: PortalSchedule;
    pack: PortalPackage;
    day: number | null;
    time: string;
    period: SchedulePeriod;
    onPeriodChange: (period: SchedulePeriod) => void;
    onTimeChange: (time: string) => void;
};

function getSlotStatus(
    day: number | null,
    selected: boolean,
    open: boolean,
): string {
    if (day === null) {
        return "Pick a day";
    }
    if (!open) {
        return "Not open";
    }
    if (selected) {
        return "Selected";
    }

    return "Open";
}

export default function TimeSlotGrid({
    schedule,
    pack,
    day,
    time,
    period,
    onPeriodChange,
    onTimeChange,
}: TimeSlotGridProps) {
    const timeStarts = useMemo(
        () => getTimeStarts(schedule, period, pack.minutes),
        [schedule, period, pack.minutes],
    );

    return (
        <section className={styles.slotSection}>
            <div className={styles.slotHeading}>
                <h2>Start time</h2>
                <div className={styles.periodToggle}>
                    <button
                        type="button"
                        aria-pressed={period === "morning"}
                        className={cx(
                            period === "morning" && styles.selected,
                        )}
                        onClick={() => onPeriodChange("morning")}
                    >
                        Morning
                    </button>
                    <button
                        type="button"
                        aria-pressed={period === "afternoon"}
                        className={cx(
                            period === "afternoon" && styles.selected,
                        )}
                        onClick={() => onPeriodChange("afternoon")}
                    >
                        Afternoon
                    </button>
                </div>
            </div>
            <div className={styles.slotGrid}>
                {timeStarts.map((start) => {
                    const label = formatSlot(start);
                    const open =
                        day !== null && isBlockOpen(schedule, pack, day, start);
                    const selected = time === label;
                    const status = getSlotStatus(day, selected, open);

                    return (
                        <button
                            key={start}
                            type="button"
                            disabled={!open}
                            aria-disabled={!open}
                            aria-pressed={selected}
                            aria-label={`${label}, ${status.toLowerCase()}`}
                            className={cx(selected && styles.selected)}
                            onClick={() => onTimeChange(label)}
                        >
                            {renderSelectedCheck(selected)}
                            <strong>{label.replace(" AM", "").replace(" PM", "")}</strong>
                            <small>{status}</small>
                        </button>
                    );
                })}
            </div>
            <p className={styles.scheduleHelper}>
                Open daily, 8 AM to 6 PM. {pack.name} sessions are{" "}
                {pack.minutes} minutes.
            </p>
        </section>
    );
}

function renderSelectedCheck(selected: boolean) {
    if (!selected) {
        return null;
    }

    return <Check size={16} />;
}
