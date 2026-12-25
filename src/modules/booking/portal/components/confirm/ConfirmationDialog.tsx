"use client";

import { LoaderCircle } from "lucide-react";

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
    /** False once the chosen time is cleared, so it can't be sent again. */
    hasSchedule: boolean;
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

    return `${dateLabel}, ${time} to ${endTime}`;
}

export default function ConfirmationDialog({
    open,
    closing,
    processing,
    hasSchedule,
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
            <h2 id="confirmation-title">Confirm your booking?</h2>
            <p id="confirmation-message">
                Your link works once, so check the details first.
            </p>

            <div className={styles.modalDetails}>
                <div className={styles.modalDetailRow}>
                    <span className={styles.modalDetailLabel}>
                        Package
                    </span>
                    <strong>{pack.name}</strong>
                </div>
                <div className={styles.modalDetailRow}>
                    <span className={styles.modalDetailLabel}>
                        Email
                    </span>
                    <strong>
                        {email.trim()}
                    </strong>
                </div>
                {renderScheduleRow(scheduleLabel)}
                <div
                    className={`${styles.modalDetailRow} ${styles.modalTotalRow}`}
                >
                    <span className={styles.modalDetailLabel}>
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
                    Go back
                </button>
                <button
                    type="button"
                    className={styles.primaryButton}
                    disabled={processing || !hasSchedule}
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

    return "Confirm booking";
}
