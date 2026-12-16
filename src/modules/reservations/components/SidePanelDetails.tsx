import type { FrontDeskReservation } from "@/components/types/front-desk.types";
import PaymentBadge from "@/components/ui/PaymentBadge";
import {
    paidCentavosOf,
    peso,
    totalCentavosOf,
} from "@/components/types/currency.types";
import Icon from "@/components/ui/Icons";
import { formatTime, statusLabel } from "@/lib/format";

type SidePanelDetailsProps = {
    reservation: FrontDeskReservation;
    onPanel: (panel: "payment" | "reschedule") => void;
    onChange: (reservation: FrontDeskReservation) => void;
    notify: (message: string, undo?: () => void) => void;
};

function addonSummary(reservation: FrontDeskReservation): string {
    if (reservation.addOns.length === 0) {
        return "None";
    }

    return reservation.addOns
        .map((item) => `${item.name} ×${item.quantity}`)
        .join(", ");
}

export default function SidePanelDetails({
    reservation,
    onPanel,
    onChange,
    notify,
}: SidePanelDetailsProps) {
    const total = totalCentavosOf(reservation);
    const paid = paidCentavosOf(reservation);
    const balance = total - paid;

    function handleCheckIn() {
        onChange({ ...reservation, status: "checked_in" });
        notify(`${reservation.customerName} checked in`);
    }

    function handleStartSession() {
        onChange({
            ...reservation,
            status: "in_session",
            startedAt: new Date(),
        });
        notify(`Session started for ${reservation.customerName}`);
    }

    function handleCompleteSession() {
        onChange({
            ...reservation,
            status: "completed",
            endedAt: new Date(),
        });
        notify(`Session completed for ${reservation.customerName}`);
    }

    function handleCancel() {
        onChange({ ...reservation, status: "cancelled" });
        notify(`${reservation.customerName} cancelled`, () => {
            onChange(reservation);
            notify("Cancellation undone");
        });
    }

    let primaryAction = null;

    if (reservation.status === "confirmed") {
        primaryAction = (
            <button
                type="button"
                className="button primary full"
                onClick={handleCheckIn}
            >
                Check in customer
            </button>
        );
    } else if (reservation.status === "checked_in") {
        primaryAction = (
            <button
                type="button"
                className="button primary full"
                onClick={handleStartSession}
            >
                Start session
            </button>
        );
    } else if (reservation.status === "in_session") {
        primaryAction = (
            <button
                type="button"
                className="button primary full"
                onClick={handleCompleteSession}
            >
                Complete session
            </button>
        );
    }

    let paymentAction = null;
    if (balance > 0 && reservation.status === "completed") {
        paymentAction = (
            <button
                type="button"
                className="button secondary full"
                onClick={() => onPanel("payment")}
            >
                <Icon name="payments" />
                Record payment
            </button>
        );
    }

    let rescheduleAction = null;
    if (
        reservation.status === "confirmed" ||
        reservation.status === "checked_in"
    ) {
        rescheduleAction = (
            <button
                type="button"
                className="button secondary full"
                onClick={() => onPanel("reschedule")}
            >
                <Icon name="clock" />
                Reschedule
            </button>
        );
    }

    let cancelAction = null;
    if (
        reservation.status !== "completed" &&
        reservation.status !== "cancelled" &&
        reservation.status !== "no_show"
    ) {
        cancelAction = (
            <button
                type="button"
                className="button danger-link full"
                onClick={handleCancel}
            >
                Cancel reservation
            </button>
        );
    }

    return (
        <>
            <PaymentBadge reservation={reservation} />
            <dl className="detail-list">
                <div>
                    <dt>Guest</dt>
                    <dd>{reservation.customerName}</dd>
                </div>
                <div>
                    <dt>Package</dt>
                    <dd>{reservation.packageName}</dd>
                </div>
                <div>
                    <dt>Schedule</dt>
                    <dd>{formatTime(reservation.scheduledAt)}</dd>
                </div>
                <div>
                    <dt>Pax</dt>
                    <dd>
                        {reservation.pax} pax · {reservation.pets} pet
                    </dd>
                </div>
                <div>
                    <dt>Backdrop</dt>
                    <dd>{reservation.backdrop}</dd>
                </div>
                <div>
                    <dt>Occasion</dt>
                    <dd>{reservation.occasion ?? "—"}</dd>
                </div>
                <div>
                    <dt>Add-ons</dt>
                    <dd>{addonSummary(reservation)}</dd>
                </div>
                <div>
                    <dt>Status</dt>
                    <dd>{statusLabel(reservation.status)}</dd>
                </div>
                <div className="strong-row">
                    <dt>Total</dt>
                    <dd>{peso(total)}</dd>
                </div>
                <div className="strong-row">
                    <dt>Balance</dt>
                    <dd>{peso(balance)}</dd>
                </div>
            </dl>
            <div className="panel-actions">
                {primaryAction}
                {paymentAction}
                {rescheduleAction}
                {cancelAction}
            </div>
        </>
    );
}
