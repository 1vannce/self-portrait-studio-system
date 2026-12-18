"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";

import { getDateForDay, getDay, formatDayAriaLabel } from "../../portal.schedule";
import type { PortalSchedule } from "../../portal.types";
import { cx } from "../../portal.utils";
import styles from "../../portal.module.css";

type WeekStripProps = {
    schedule: PortalSchedule;
    weekStart: number;
    selectedDay: number | null;
    onSelectDay: (day: number) => void;
    onMoveWeek: (amount: number) => void;
};

export default function WeekStrip({
    schedule,
    weekStart,
    selectedDay,
    onSelectDay,
    onMoveWeek,
}: WeekStripProps) {
    const weekDays = Array.from({ length: 7 }, (_, index) => weekStart + index);
    const previousDisabled = weekStart <= schedule.minWeekStart;
    const nextDisabled = weekStart >= schedule.maxWeekStart;
    const monthLabel = getDateForDay(schedule, weekStart).toLocaleDateString(
        "en-US",
        { month: "long", year: "numeric" },
    );

    return (
        <section className={styles.scheduleSection}>
            <div className={styles.weekHeading}>
                <h2>{monthLabel}</h2>
                <div className={styles.weekNav}>
                    <button
                        type="button"
                        onClick={() => onMoveWeek(-7)}
                        disabled={previousDisabled}
                        aria-label="Previous week"
                    >
                        <ArrowLeft size={18} />
                    </button>
                    <button
                        type="button"
                        onClick={() => onMoveWeek(7)}
                        disabled={nextDisabled}
                        aria-label="Next week"
                    >
                        <ArrowRight size={18} />
                    </button>
                </div>
            </div>
            <div className={styles.dayStrip} aria-label="Choose a date">
                {weekDays.map((date) => {
                    const dayInfo = getDay(schedule, date);
                    let full = false;
                    if (dayInfo) {
                        full = dayInfo.isFull;
                    }
                    const past = date < schedule.today;
                    const disabled = past || full;
                    const dateObject = getDateForDay(schedule, date);

                    return (
                        <button
                            key={date}
                            type="button"
                            disabled={disabled}
                            aria-disabled={disabled}
                            aria-pressed={selectedDay === date}
                            aria-label={formatDayAriaLabel(schedule, date, full)}
                            className={cx(
                                styles.dayButton,
                                selectedDay === date && styles.selected,
                            )}
                            onClick={() => onSelectDay(date)}
                        >
                            <small>
                                {dateObject.toLocaleDateString("en-US", {
                                    weekday: "short",
                                })}
                            </small>
                            <strong>{dateObject.getDate()}</strong>
                            {renderTodayMarker(date === schedule.today)}
                        </button>
                    );
                })}
            </div>
        </section>
    );
}

function renderTodayMarker(isToday: boolean) {
    if (!isToday) {
        return null;
    }

    return <i aria-hidden="true" />;
}
