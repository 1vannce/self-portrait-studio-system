"use client";

import {
    CalendarDays,
    LoaderCircle,
    Mail,
    Package,
    PhilippinePeso,
} from "lucide-react";

import ConfirmDialog from "@/components/ui/ConfirmDialog";

import { formatPeso } from "../../portal.pricing";
import {
    formatSlot,
    getDateForDay,
    parseSlot,
} from "../../portal.schedule";
import type { PortalPackage, PortalSchedule } from "../../portal.types";
import styles from "../../portal.module.css";

type ConfirmationDialogProps = {
    open: boolean;
    closing: boolean;
    processing: boolean;
    pack: PortalPackage;
    schedule: PortalSchedule;
    email: string;
    day: number | null;
    time: string;
    sessionMinutes: number;
    total: number;
    onClose: () => void;
    /** A booking failure from the server, shown above the actions. */
    error: string | null;
    onConfirm: () => void;
};

function getScheduleLabel(
    schedule: PortalSchedule,
    day: number | null,
    time: string,
    sessionMinutes: number,
): string | null {
    if (day === null || !time) {
        return null;
    }

    const dateLabel = getDateForDay(schedule, day).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
    });
    const endTime = formatSlot(parseSlot(time) + sessionMinutes);

    return `${dateLabel} · ${time} – ${endTime}`;
}

export default function ConfirmationDialog({
    open,
    closing,
    processing,
    pack,
    schedule,
    email,
    day,
    time,
    sessionMinutes,
    total,
    error,
    onClose,
    onConfirm,
}: ConfirmationDialogProps) {
    const scheduleLabel = getScheduleLabel(
        schedule,
        day,
        time,
        sessionMinutes,
    );

    return (
        <ConfirmDialog
            open={open}
            closing={closing}
            closeDisabled={processing}
            labelledBy="confirmation-title"
            describedBy="confirmation-message"
            onRequestClose={onClose}
            backdropClassName={styles.modalBackdrop}
            dialogClassName={styles.confirmationModal}
            closingClassName={styles.closing}
        >
            <div className={styles.modalCheck} aria-hidden="true">
                <span className={styles.modalCheckRipple} />
                <svg viewBox="0 0 48 48">
                    <path d="m14.5 24.5 6.5 6.5 13-14" />
                </svg>
            </div>
            <p className={styles.modalPill}>One last check</p>
            <h2 id="confirmation-title">Confirm your booking?</h2>
            <p id="confirmation-message">
                Are you sure you want to confirm this booking?
            </p>

            <div className={styles.modalDetails}>
                <div className={styles.modalDetailRow}>
                    <span className={styles.modalDetailLabel}>
                        <Package size={19} />
                        Package
                    </span>
                    <strong>{pack.name}</strong>
                </div>
                <div className={styles.modalDetailRow}>
                    <span className={styles.modalDetailLabel}>
                        <Mail size={19} />
                        Email
                    </span>
                    <strong className={styles.modalEmail}>
                        {email.trim()}
                    </strong>
                </div>
                {renderScheduleRow(scheduleLabel)}
                <div
                    className={`${styles.modalDetailRow} ${styles.modalTotalRow}`}
                >
                    <span className={styles.modalDetailLabel}>
                        <PhilippinePeso size={19} />
                        Total
                    </span>
                    <strong>{formatPeso(total)}</strong>
                </div>
            </div>

            {renderError(error)}

            <div className={styles.modalActions}>
                <button
                    type="button"
                    className={styles.secondaryButton}
                    disabled={processing}
                    onClick={onClose}
                    autoFocus
                >
                    Cancel
                </button>
                <button
                    type="button"
                    className={styles.primaryButton}
                    disabled={processing}
                    onClick={onConfirm}
                    aria-busy={processing}
                >
                    {renderConfirmLabel(processing)}
                </button>
            </div>
        </ConfirmDialog>
    );
}

function renderError(error: string | null) {
    if (!error) {
        return null;
    }

    return (
        <p className={styles.fieldError} role="alert">
            {error}
        </p>
    );
}

function renderScheduleRow(scheduleLabel: string | null) {
    if (!scheduleLabel) {
        return null;
    }

    return (
        <div className={styles.modalDetailRow}>
            <span className={styles.modalDetailLabel}>
                <CalendarDays size={19} />
                Schedule
            </span>
            <strong>{scheduleLabel}</strong>
        </div>
    );
}

function renderConfirmLabel(processing: boolean) {
    if (processing) {
        return (
            <>
                <LoaderCircle className={styles.spinner} size={18} />
                Confirming…
            </>
        );
    }

    return "Yes, confirm booking";
}
