import {
    paidCentavosOf,
    peso,
    toCentavos,
    totalCentavosOf,
} from "@/components/types/currency.types";
import EmptyState from "@/components/ui/EmptyState";
import PaymentBadge from "@/components/ui/PaymentBadge";
import Skeleton from "@/components/ui/Skeleton";
import { formatDateTime, statusLabel } from "@/lib/format";
import type { ReservationReadDTO } from "@/schemas";

type ReservationDetailPanelProps = {
    reservation: ReservationReadDTO | null;
    loading: boolean;
    error: string | null;
    onRetry: () => void;
};

function addonSummary(reservation: ReservationReadDTO): string {
    if (reservation.addOns.length === 0) {
        return "None";
    }

    return reservation.addOns
        .map((item) => `${item.name} ×${item.quantity}`)
        .join(", ");
}

function paymentMethodLabel(method: "cash" | "qrph"): string {
    if (method === "cash") {
        return "Cash";
    }

    return "QRPh";
}

function DetailSkeleton() {
    return (
        <div className="detail-skeleton" aria-hidden="true">
            <Skeleton style={{ width: "34%", height: 10 }} />
            <Skeleton style={{ width: "68%", height: 22, marginTop: 12 }} />
            <Skeleton
                style={{ width: "100%", height: 1, marginTop: 22 }}
            />
            {[0, 1, 2, 3, 4].map((item) => (
                <div key={item} className="detail-skeleton-row">
                    <Skeleton style={{ width: "30%", height: 10 }} />
                    <Skeleton style={{ width: "52%", height: 10 }} />
                </div>
            ))}
        </div>
    );
}

export default function ReservationDetailPanel({
    reservation,
    loading,
    error,
    onRetry,
}: ReservationDetailPanelProps) {
    if (loading) {
        return (
            <aside className="side-panel card" aria-busy="true">
                <div className="panel-inner">
                    <header className="panel-heading">
                        <p className="overline">RESERVATION</p>
                        <h2>Loading details</h2>
                        <p>Reading the latest reservation record.</p>
                    </header>
                    <DetailSkeleton />
                </div>
            </aside>
        );
    }

    if (error) {
        return (
            <aside className="side-panel card">
                <div className="panel-inner">
                    <div role="alert">
                        <EmptyState
                            compact
                            icon="reservations"
                            title="Unable to load reservation"
                            description={error}
                            action={
                                <button
                                    type="button"
                                    className="button secondary"
                                    onClick={onRetry}
                                >
                                    Try again
                                </button>
                            }
                        />
                    </div>
                </div>
            </aside>
        );
    }

    if (!reservation) {
        return (
            <aside className="side-panel card">
                <div className="panel-inner">
                    <EmptyState
                        compact
                        icon="reservations"
                        title="Select a reservation"
                        description="Choose Open on a reservation to view its package, schedule, and balance."
                    />
                </div>
            </aside>
        );
    }

    const total = totalCentavosOf(reservation);
    const paid = paidCentavosOf(reservation);
    const balance = total - paid;

    let paymentsSection = null;
    if (reservation.payments.length > 0) {
        paymentsSection = (
            <div className="detail-payments">
                <h3>Payments</h3>
                <div className="payment-list">
                    {reservation.payments.map((payment) => {
                        let reference = "";
                        if (payment.referenceNo) {
                            reference = ` · ${payment.referenceNo}`;
                        }

                        return (
                            <div key={payment.id}>
                                <div>
                                    <strong>
                                        {paymentMethodLabel(payment.method)} ·{" "}
                                        {peso(toCentavos(payment.amount))}
                                    </strong>
                                    <span>
                                        {formatDateTime(payment.paidAt)}
                                        {reference}
                                    </span>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        );
    }

    return (
        <aside className="side-panel card">
            <div className="panel-inner">
                <header className="panel-heading">
                    <p className="overline">{reservation.code}</p>
                    <div className="detail-heading-name">
                        <h2>{reservation.customerName}</h2>
                        <PaymentBadge reservation={reservation} />
                    </div>
                    <p>
                        {reservation.packageName} · {reservation.pax} pax
                    </p>
                </header>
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
                        <dd>{formatDateTime(reservation.scheduledAt)}</dd>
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
                {paymentsSection}
                <p className="panel-hint">Read-only reservation details</p>
            </div>
        </aside>
    );
}
