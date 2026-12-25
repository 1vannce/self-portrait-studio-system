"use client";

import { useState } from "react";

import { useFrontDesk } from "@/components/shell/useFrontDesk";
import {
    countedPaymentsOf,
    paidCentavosOf,
    peso,
    toCentavos,
    totalCentavosOf,
} from "@/components/types/currency.types";
import EmptyState from "@/components/ui/EmptyState";
import Icon from "@/components/ui/Icons";
import Modal, { FormError } from "@/components/ui/Modal";
import PaymentBadge from "@/components/ui/PaymentBadge";
import StatusBadge from "@/components/ui/StatusBadge";
import { formatDateTime, statusLabel } from "@/lib/format";
import { useAction } from "@/lib/use-action";
import { useNow } from "@/lib/use-now";
import PaymentDialog from "@/modules/payments/components/PaymentDialog";
import type { ReservationReadDTO } from "@/schemas";

import { takeReservationStepAction } from "../reservation.actions";
import {
    overtimeAt,
    stepProblem,
    type ReservationStep,
} from "../reservation.rules";
import AddonsDialog from "./AddonsDialog";
import RescheduleDialog from "./RescheduleDialog";
import SessionTimer from "./SessionTimer";

type ReservationPanelProps = {
    reservation: ReservationReadDTO | null;
    /** Shown when no reservation is selected. */
    emptyText: string;
    onChanged: (reservation: ReservationReadDTO) => void;
};

/** The usual next step for each status that has one. */
const nextStep: Partial<
    Record<
        ReservationReadDTO["status"],
        { step: ReservationStep; label: string; done: string }
    >
> = {
    confirmed: { step: "check_in", label: "Check in", done: "checked in" },
    checked_in: {
        step: "start_session",
        label: "Start session",
        done: "started their session",
    },
    in_session: {
        step: "complete_session",
        label: "Complete session",
        done: "completed their session",
    },
};

const methodLabels = { cash: "Cash", qrph: "QRPh" };

type StepToConfirm = "complete_session" | "cancel" | "mark_no_show";
type OpenDialog = "payment" | "reschedule" | "addons" | StepToConfirm | null;

/** Everything staff see and do for one reservation. */
export default function ReservationPanel({
    reservation,
    emptyText,
    onChanged,
}: ReservationPanelProps) {
    if (!reservation) {
        return (
            <aside className="side-panel card">
                <div className="panel-inner">
                    <EmptyState
                        compact
                        icon="reservations"
                        title="No reservation selected"
                        description={emptyText}
                    />
                </div>
            </aside>
        );
    }
    // The key closes any open dialog when another reservation is selected.
    return (
        <PanelContent
            key={reservation.id}
            reservation={reservation}
            onChanged={onChanged}
        />
    );
}

function PanelContent({
    reservation,
    onChanged,
}: {
    reservation: ReservationReadDTO;
    onChanged: (reservation: ReservationReadDTO) => void;
}) {
    const { notify } = useFrontDesk();
    const now = useNow(30_000);
    const [dialog, setDialog] = useState<OpenDialog>(null);
    const next = nextStep[reservation.status];
    const { busy, error, run } = useAction<ReservationReadDTO>((updated) => {
        onChanged(updated);
        notify(`${updated.customerName} ${next?.done}`);
    });

    const { status, startedAt } = reservation;
    const total = totalCentavosOf(reservation);
    const balance = total - paidCentavosOf(reservation);

    function finish(message: string) {
        return (updated: ReservationReadDTO) => {
            setDialog(null);
            onChanged(updated);
            notify(message);
        };
    }

    let timer = null;
    if (status === "in_session" && startedAt) {
        timer = <SessionTimer reservation={{ ...reservation, startedAt }} />;
    }

    let primaryAction = null;
    if (next) {
        const problem = stepProblem(next.step, reservation, now);
        let hint = null;
        if (problem) {
            hint = <p className="field-hint">{problem}</p>;
        }
        primaryAction = (
            <>
                <button
                    type="button"
                    className="button primary full"
                    disabled={busy || problem !== null}
                    aria-busy={busy}
                    onClick={() => {
                        if (next.step === "complete_session") {
                            setDialog("complete_session");
                            return;
                        }
                        void run(() =>
                            takeReservationStepAction(reservation.id, next.step),
                        );
                    }}
                >
                    {next.label}
                </button>
                {hint}
            </>
        );
    } else if (status === "completed" && balance > 0) {
        primaryAction = (
            <button
                type="button"
                className="button primary full"
                onClick={() => setDialog("payment")}
            >
                Record payment
            </button>
        );
    }

    const actions: { label: string; open: OpenDialog; danger?: boolean }[] = [];
    if (status !== "cancelled" && status !== "no_show") {
        actions.push({ label: "Add-ons", open: "addons" });
    }
    if (status === "confirmed") {
        actions.push({ label: "Reschedule", open: "reschedule" });
    }
    if (stepProblem("mark_no_show", reservation, now) === null) {
        actions.push({ label: "No-show", open: "mark_no_show", danger: true });
    }
    if (stepProblem("cancel", reservation, now) === null) {
        actions.push({ label: "Cancel", open: "cancel", danger: true });
    }

    let openDialog = null;
    if (dialog === "payment") {
        openDialog = (
            <PaymentDialog
                reservation={reservation}
                onClose={() => setDialog(null)}
                onPaid={finish(`Payment recorded for ${reservation.customerName}`)}
            />
        );
    } else if (dialog === "reschedule") {
        openDialog = (
            <RescheduleDialog
                reservation={reservation}
                onClose={() => setDialog(null)}
                onSaved={finish(`${reservation.customerName} rescheduled`)}
            />
        );
    } else if (dialog === "addons") {
        openDialog = (
            <AddonsDialog
                reservation={reservation}
                onClose={() => setDialog(null)}
                onChanged={onChanged}
            />
        );
    } else if (dialog !== null) {
        openDialog = (
            <ConfirmStepDialog
                step={dialog}
                reservation={reservation}
                onClose={() => setDialog(null)}
                onDone={finish(confirmCopy[dialog].done(reservation))}
            />
        );
    }

    return (
        <aside className="side-panel card" aria-label="Reservation">
            <div className="panel-inner">
                <header className="panel-heading">
                    <h2>{reservation.customerName}</h2>
                    <p>
                        {formatDateTime(reservation.scheduledAt)}, {reservation.code}
                    </p>
                    <div className="row-status">
                        <StatusBadge status={statusLabel(status)} />
                        <PaymentBadge reservation={reservation} />
                    </div>
                </header>
                {timer}
                <div className="panel-actions">
                    <FormError message={error} />
                    {primaryAction}
                    <div className="panel-secondary">
                        {actions.map((action) => {
                            let className = "text-button";
                            if (action.danger) {
                                className = "text-button danger";
                            }
                            return (
                                <button
                                    key={action.label}
                                    type="button"
                                    className={className}
                                    disabled={busy}
                                    onClick={() => setDialog(action.open)}
                                >
                                    {action.label}
                                </button>
                            );
                        })}
                    </div>
                </div>
                <dl className="detail-list">
                    <Detail label="Package" value={reservation.packageName} />
                    <Detail label="People" value={String(reservation.pax)} />
                    <PetsDetail pets={reservation.pets} />
                    <div>
                        <dt>Backdrop</dt>
                        <dd className="backdrop-value">
                            <span className={`swatch ${reservation.backdrop}`} />
                            {reservation.backdrop}
                        </dd>
                    </div>
                    <OccasionDetail occasion={reservation.occasion} />
                </dl>
                <Bill reservation={reservation} total={total} balance={balance} />
            </div>
            {openDialog}
        </aside>
    );
}

function Detail({ label, value }: { label: string; value: string }) {
    return (
        <div>
            <dt>{label}</dt>
            <dd>{value}</dd>
        </div>
    );
}

function PetsDetail({ pets }: { pets: number }) {
    if (pets === 0) {
        return null;
    }
    return <Detail label="Pets" value={String(pets)} />;
}

function OccasionDetail({ occasion }: { occasion?: string | null }) {
    if (!occasion) {
        return null;
    }
    return <Detail label="Occasion" value={occasion} />;
}

type BillProps = {
    reservation: ReservationReadDTO;
    total: number;
    balance: number;
};

/**
 * The bill, which is also what prints as the receipt. Reversed payments show on
 * the Payments screen only.
 */
function Bill({ reservation, total, balance }: BillProps) {
    const payments = countedPaymentsOf(reservation);
    const overtime = toCentavos(reservation.overtimeCharge);
    let overtimeRow = null;
    if (overtime > 0) {
        overtimeRow = (
            <div>
                <span>Overtime</span>
                <span>{peso(overtime)}</span>
            </div>
        );
    }

    let printButton = null;
    if (payments.length > 0) {
        printButton = (
            <button
                type="button"
                className="button secondary full"
                onClick={() => window.print()}
            >
                <Icon name="print" />
                Print receipt
            </button>
        );
    }

    return (
        <section className="receipt" aria-label="Bill">
            <div className="receipt-print-head">
                <strong>OH MEDIA Self-Portrait Studio</strong>
                <span>{reservation.code}</span>
                <span>{reservation.customerName}</span>
                <span>{formatDateTime(reservation.scheduledAt)}</span>
            </div>
            <div className="receipt-table">
                <div>
                    <span>{reservation.packageName}</span>
                    <span>{peso(toCentavos(reservation.packagePrice))}</span>
                </div>
                {reservation.addOns.map((line) => (
                    <div key={line.id}>
                        <span>
                            {line.name} × {line.quantity}
                        </span>
                        <span>
                            {peso(toCentavos(line.unitPrice) * line.quantity)}
                        </span>
                    </div>
                ))}
                {overtimeRow}
                <div className="receipt-total">
                    <strong>Total</strong>
                    <strong>{peso(total)}</strong>
                </div>
                {payments.map((payment) => (
                    <div key={payment.id}>
                        <span>
                            {methodLabels[payment.method]},{" "}
                            {formatDateTime(payment.paidAt)}
                            <PaymentReference value={payment.referenceNo} />
                        </span>
                        <span>−{peso(toCentavos(payment.amount))}</span>
                    </div>
                ))}
                <div className="receipt-total">
                    <strong>Balance</strong>
                    <strong>{peso(balance)}</strong>
                </div>
            </div>
            {printButton}
        </section>
    );
}

function PaymentReference({ value }: { value: string | null }) {
    if (value === null) {
        return null;
    }
    return <small>Ref. {value}</small>;
}

type ConfirmCopy = {
    title: string;
    message: (reservation: ReservationReadDTO, now: Date) => string;
    confirm: string;
    keep: string;
    done: (reservation: ReservationReadDTO) => string;
    danger: boolean;
};

const confirmCopy: Record<StepToConfirm, ConfirmCopy> = {
    complete_session: {
        title: "Complete session?",
        message: (reservation, now) => {
            if (!reservation.startedAt) {
                return "This stops the session timer.";
            }
            const overtime = overtimeAt(
                { ...reservation, startedAt: reservation.startedAt },
                now,
            );
            if (overtime.intervals === 0) {
                return "This stops the timer. There is no overtime to charge.";
            }
            return `This stops the timer and adds ${peso(toCentavos(overtime.charge))} of overtime to the bill.`;
        },
        confirm: "Complete session",
        keep: "Keep going",
        done: (reservation) => `${reservation.customerName}'s session completed`,
        danger: false,
    },
    cancel: {
        title: "Cancel reservation?",
        message: (reservation) =>
            `${reservation.customerName}'s time slot opens up for someone else. This cannot be undone.`,
        confirm: "Cancel reservation",
        keep: "Keep reservation",
        done: (reservation) => `${reservation.customerName}'s reservation cancelled`,
        danger: true,
    },
    mark_no_show: {
        title: "Mark as no-show?",
        message: (reservation) =>
            `Use this when ${reservation.customerName} did not arrive. The time slot opens up, and this cannot be undone.`,
        confirm: "Mark as no-show",
        keep: "Keep waiting",
        done: (reservation) => `${reservation.customerName} marked as a no-show`,
        danger: true,
    },
};

type ConfirmStepDialogProps = {
    step: StepToConfirm;
    reservation: ReservationReadDTO;
    onClose: () => void;
    onDone: (reservation: ReservationReadDTO) => void;
};

function ConfirmStepDialog({
    step,
    reservation,
    onClose,
    onDone,
}: ConfirmStepDialogProps) {
    const now = useNow(1000);
    const copy = confirmCopy[step];
    const { busy, error, run } = useAction<ReservationReadDTO>(onDone);

    let confirmClass = "button primary";
    if (copy.danger) {
        confirmClass = "button danger";
    }
    let confirmText = copy.confirm;
    if (busy) {
        confirmText = "Saving…";
    }

    return (
        <Modal title={copy.title} busy={busy} onClose={onClose}>
            <div className="modal-content addon-editor-content">
                <FormError message={error} />
                <p>{copy.message(reservation, now)}</p>
            </div>
            <div className="modal-footer">
                <button
                    type="button"
                    className="button secondary"
                    disabled={busy}
                    onClick={onClose}
                >
                    {copy.keep}
                </button>
                <button
                    type="button"
                    className={confirmClass}
                    disabled={busy}
                    aria-busy={busy}
                    onClick={() =>
                        void run(() =>
                            takeReservationStepAction(reservation.id, step),
                        )
                    }
                >
                    {confirmText}
                </button>
            </div>
        </Modal>
    );
}
