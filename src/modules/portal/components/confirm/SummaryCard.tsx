"use client";

import { Clock, Pencil } from "lucide-react";

import { formatPeso } from "../../portal.pricing";
import {
    formatBookingDate,
    formatSlot,
    parseSlot,
} from "../../portal.schedule";
import type { PortalPackage, PortalSchedule } from "../../portal.types";
import styles from "../../portal.module.css";

type SummaryCardProps = {
    pack: PortalPackage;
    schedule: PortalSchedule;
    day: number | null;
    time: string;
    sessionMinutes: number;
    sessionPrice: number;
    onEdit?: () => void;
};

function getDateHeading(
    schedule: PortalSchedule,
    day: number | null,
): string {
    if (day === null) {
        return "Schedule to be confirmed";
    }

    return formatBookingDate(schedule, day);
}

function getTimeRange(time: string, sessionMinutes: number): string {
    if (!time) {
        return "";
    }

    const endTime = formatSlot(parseSlot(time) + sessionMinutes);
    return `${time} – ${endTime}`;
}

export default function SummaryCard({
    pack,
    schedule,
    day,
    time,
    sessionMinutes,
    sessionPrice,
    onEdit,
}: SummaryCardProps) {
    return (
        <article className={styles.summaryCard}>
            <div className={styles.summaryMain}>
                <div>
                    <p className={styles.eyebrow}>Your session</p>
                    <h2>{getDateHeading(schedule, day)}</h2>
                    {renderTimeRange(getTimeRange(time, sessionMinutes))}
                </div>
                {renderEditButton(onEdit)}
            </div>
            <div className={styles.summaryFooter}>
                <span>
                    <strong>{pack.name}</strong> ·{" "}
                    {formatPeso(sessionPrice)}
                </span>
                {renderDuration(sessionMinutes)}
            </div>
        </article>
    );
}

function renderTimeRange(timeRange: string) {
    if (!timeRange) {
        return null;
    }

    return <p className={styles.summaryTime}>{timeRange}</p>;
}

function renderEditButton(onEdit: (() => void) | undefined) {
    if (!onEdit) {
        return null;
    }

    return (
        <button type="button" onClick={onEdit} aria-label="Edit session">
            <Pencil size={18} />
        </button>
    );
}

function renderDuration(sessionMinutes: number) {
    if (sessionMinutes <= 0) {
        return null;
    }

    return (
        <span>
            <Clock size={16} />
            {sessionMinutes} min
        </span>
    );
}
