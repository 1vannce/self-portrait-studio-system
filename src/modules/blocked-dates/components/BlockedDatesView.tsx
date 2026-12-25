"use client";

import { useEffect, useState, type ReactNode } from "react";

import { useFrontDesk } from "@/components/shell/useFrontDesk";
import EmptyState from "@/components/ui/EmptyState";
import Icon from "@/components/ui/Icons";
import Modal, { FormError } from "@/components/ui/Modal";
import PageSkeleton from "@/components/ui/PageSkeleton";
import { formatStudioDate } from "@/lib/format";
import { useAction } from "@/lib/use-action";
import type { ResponseBlockedDateDTO } from "@/schemas";

import {
    getBlockedDatesAction,
    unblockDateAction,
} from "../blocked-dates.actions";
import type { BlockedDateRecord } from "../blocked-dates.service";
import BlockDateDialog from "./BlockDateDialog";

function reservationsText(count: number): string {
    if (count === 0) {
        return "None";
    }
    return `${count} to move`;
}

export default function BlockedDatesView() {
    const { role, notify } = useFrontDesk();
    const [dates, setDates] = useState<BlockedDateRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [attempt, setAttempt] = useState(0);
    const [adding, setAdding] = useState(false);
    const [unblocking, setUnblocking] = useState<BlockedDateRecord | null>(
        null,
    );

    useEffect(() => {
        if (role !== "Admin") {
            return;
        }

        let active = true;

        async function load() {
            let message = "Unable to load blocked dates. Please try again.";
            try {
                const result = await getBlockedDatesAction();
                if (!active) {
                    return;
                }
                if (result.success) {
                    setDates(result.data);
                    setLoadError(null);
                    setLoading(false);
                    return;
                }
                message = result.error;
            } catch {
                if (!active) {
                    return;
                }
            }
            setLoadError(message);
            setLoading(false);
        }

        void load();

        return () => {
            active = false;
        };
    }, [attempt, role]);

    if (role !== "Admin") {
        return null;
    }
    if (loading) {
        return <PageSkeleton page="Blocked dates" />;
    }

    /** Loads the list again behind whatever is on screen. */
    function reload() {
        setAttempt((value) => value + 1);
    }

    function retry() {
        setLoading(true);
        setLoadError(null);
        reload();
    }

    let content: ReactNode = (
        <EmptyState
            icon="today"
            title="No blocked dates coming up"
            description="Block a date when the studio is closed, such as a public holiday or a team event."
        />
    );
    if (loadError) {
        content = (
            <div role="alert">
                <EmptyState
                    icon="today"
                    title="Unable to load blocked dates"
                    description={loadError}
                    action={
                        <button
                            type="button"
                            className="button secondary"
                            onClick={retry}
                        >
                            Try again
                        </button>
                    }
                />
            </div>
        );
    } else if (dates.length > 0) {
        content = (
            <div className="table-wrap">
                <table>
                    <thead>
                        <tr>
                            <th>Date</th>
                            <th>Reason</th>
                            <th>Reservations</th>
                            <th>Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {dates.map((item) => (
                            <tr key={item.id}>
                                <td>
                                    <strong>
                                        {formatStudioDate(item.date)}
                                    </strong>
                                </td>
                                <td className="wide-cell">{item.reason}</td>
                                <td>
                                    {reservationsText(
                                        item.confirmedReservations,
                                    )}
                                </td>
                                <td>
                                    <button
                                        type="button"
                                        className="table-button"
                                        aria-label={`Unblock ${formatStudioDate(item.date)}`}
                                        onClick={() => setUnblocking(item)}
                                    >
                                        Unblock
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        );
    }

    let dialog = null;
    if (adding) {
        dialog = (
            <BlockDateDialog
                onClose={() => setAdding(false)}
                onConflict={reload}
                onBlocked={(blocked) => {
                    setAdding(false);
                    reload();
                    notify(`${formatStudioDate(blocked.date)} is blocked`);
                }}
            />
        );
    } else if (unblocking) {
        dialog = (
            <UnblockDialog
                blockedDate={unblocking}
                onClose={() => setUnblocking(null)}
                onConflict={reload}
                onUnblocked={(removed) => {
                    setUnblocking(null);
                    reload();
                    notify(`${formatStudioDate(removed.date)} is open again`);
                }}
            />
        );
    }

    return (
        <div className="admin-stack">
            <section className="page-card card staff-card">
                <header className="page-card-head">
                    <div>
                        <p>
                            Nobody can book a blocked date. Reservations already
                            on it stay until staff reschedule or cancel them.
                        </p>
                    </div>
                    <button
                        type="button"
                        className="button primary"
                        disabled={loadError !== null}
                        onClick={() => setAdding(true)}
                    >
                        <Icon name="plus" />
                        Block a date
                    </button>
                </header>
                <div className="staff-table-body">{content}</div>
            </section>
            {dialog}
        </div>
    );
}

type UnblockDialogProps = {
    blockedDate: BlockedDateRecord;
    onClose: () => void;
    onUnblocked: (removed: ResponseBlockedDateDTO) => void;
    /** Runs when someone else already unblocked the date. */
    onConflict: () => void;
};

function UnblockDialog({
    blockedDate,
    onClose,
    onUnblocked,
    onConflict,
}: UnblockDialogProps) {
    const { busy, error, run } = useAction<ResponseBlockedDateDTO>(
        onUnblocked,
        onConflict,
    );

    let confirmText = "Unblock date";
    if (busy) {
        confirmText = "Saving…";
    }

    return (
        <Modal title="Unblock this date?" busy={busy} onClose={onClose}>
            <div className="modal-content addon-editor-content">
                <FormError message={error} />
                <p>
                    {formatStudioDate(blockedDate.date)} ({blockedDate.reason})
                    opens up, and customers can book it right away.
                </p>
            </div>
            <div className="modal-footer">
                <button
                    type="button"
                    className="button secondary"
                    autoFocus
                    disabled={busy}
                    onClick={onClose}
                >
                    Keep it blocked
                </button>
                <button
                    type="button"
                    className="button primary"
                    disabled={busy}
                    aria-busy={busy}
                    onClick={() =>
                        void run(() => unblockDateAction(blockedDate.id))
                    }
                >
                    {confirmText}
                </button>
            </div>
        </Modal>
    );
}
