"use client";

import { Pencil } from "lucide-react";

import { formatPeso } from "../../portal.pricing";
import {
    formatBookingDate,
    formatSlot,
    parseSlot,
} from "../../portal.schedule";
import type {
    PortalBackdrop,
    PortalPackage,
    PortalSchedule,
} from "../../portal.types";
import { cx } from "../../portal.utils";
import styles from "../../portal.module.css";

type SummaryCardProps = {
    pack: PortalPackage;
    schedule: PortalSchedule;
    day: number | null;
    time: string;
    sessionMinutes: number;
    sessionPrice: number;
    /** The chosen backdrop. The card takes its colour, like the paper roll. */
    backdrop?: PortalBackdrop;
    onEdit?: () => void;
};

const LIGHT_BACKDROPS = ["White", "Gray"];

/** The first backdrop the customer chose, or undefined before they choose. */
export function findBackdrop(
    options: PortalBackdrop[],
    chosen: string[],
): PortalBackdrop | undefined {
    return options.find((option) => option.name === chosen[0]);
}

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
    return `${time} to ${endTime}`;
}

export default function SummaryCard({
    pack,
    schedule,
    day,
    time,
    sessionMinutes,
    sessionPrice,
    backdrop,
    onEdit,
}: SummaryCardProps) {
    const isLight =
        backdrop !== undefined && LIGHT_BACKDROPS.includes(backdrop.name);

    return (
        <article
            className={cx(styles.summaryCard, isLight && styles.onLight)}
            style={{ background: backdrop?.color }}
        >
            <div className={styles.summaryMain}>
                <div>
                    <h2>{getDateHeading(schedule, day)}</h2>
                    {renderTimeRange(getTimeRange(time, sessionMinutes))}
                </div>
                {renderEditButton(onEdit)}
            </div>
            <div className={styles.summaryFooter}>
                <span>
                    <strong>{pack.name}</strong> {formatPeso(sessionPrice)}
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
        <span>{sessionMinutes} minutes</span>
    );
}
