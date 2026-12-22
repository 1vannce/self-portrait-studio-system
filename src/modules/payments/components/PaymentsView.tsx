"use client";

import { useState } from "react";

import { useFrontDesk } from "@/components/shell/useFrontDesk";
import {
    paidCentavosOf,
    peso,
    toCentavos,
    totalCentavosOf,
} from "@/components/types/currency.types";
import EmptyState from "@/components/ui/EmptyState";
import PageSkeleton from "@/components/ui/PageSkeleton";
import { toStudioDate } from "@/db/studio-schedule";
import { formatDateTime } from "@/lib/format";
import { getReservationsAction } from "@/modules/reservations/reservation.actions";
import { useReservations } from "@/modules/reservations/components/useReservations";
import type { ReservationReadDTO, ResponsePaymentDTO } from "@/schemas";

import PaymentDialog from "./PaymentDialog";

type PaymentRow = ResponsePaymentDTO & { code: string; customerName: string };

const methodLabels = { cash: "Cash", qrph: "QRPh" };

function balanceOf(reservation: ReservationReadDTO): number {
    return totalCentavosOf(reservation) - paidCentavosOf(reservation);
}

export default function PaymentsView() {
    const { version, notify } = useFrontDesk();
    const { reservations, loading, error, retry, replace } = useReservations(
        getReservationsAction,
        { version },
    );
    const [paying, setPaying] = useState<ReservationReadDTO | null>(null);

    if (loading) {
        return <PageSkeleton page="Payments" />;
    }
    if (error) {
        return (
            <div role="alert">
                <EmptyState
                    icon="payments"
                    title="Unable to load payments"
                    description={error}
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
    }

    // Customers pay after the session, so only completed ones can owe money.
    const unpaid = reservations.filter(
        (item) => item.status === "completed" && balanceOf(item) > 0,
    );
    let owed = 0;
    for (const reservation of unpaid) {
        owed += balanceOf(reservation);
    }

    const rows: PaymentRow[] = [];
    for (const { code, customerName, payments } of reservations) {
        for (const payment of payments) {
            rows.push({ ...payment, code, customerName });
        }
    }
    rows.sort((left, right) => right.paidAt.getTime() - left.paidAt.getTime());

    const today = toStudioDate(new Date());
    const collected = { cash: 0, qrph: 0 };
    for (const row of rows) {
        if (toStudioDate(row.paidAt) === today) {
            collected[row.method] += toCentavos(row.amount);
        }
    }

    let unpaidContent = (
        <EmptyState
            icon="check"
            title="Nothing to collect"
            description="A completed session shows up here until it is paid in full."
        />
    );
    if (unpaid.length > 0) {
        unpaidContent = (
            <ul className="balances-list">
                {unpaid.map((reservation) => (
                    <li key={reservation.id} className="balance-row">
                        <span className="balance-identity">
                            <strong>{reservation.customerName}</strong>
                            <span>
                                {reservation.code},{" "}
                                {formatDateTime(reservation.scheduledAt)}
                            </span>
                        </span>
                        <strong className="balance-amounts">
                            {peso(balanceOf(reservation))}
                        </strong>
                        <button
                            type="button"
                            className="table-button primary-small"
                            aria-label={`Record payment for ${reservation.customerName}`}
                            onClick={() => setPaying(reservation)}
                        >
                            Record payment
                        </button>
                    </li>
                ))}
            </ul>
        );
    }

    let historyContent = (
        <EmptyState
            icon="payments"
            title="No payments yet"
            description="Cash and QRPh payments appear here once staff record them."
        />
    );
    if (rows.length > 0) {
        historyContent = (
            <div className="payments-scroll">
                <table className="payments-compact-table">
                    <thead>
                        <tr>
                            <th>Paid</th>
                            <th>Customer</th>
                            <th>Method</th>
                            <th className="numeric-column">Amount</th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((row) => (
                            <tr key={row.id}>
                                <td>{formatDateTime(row.paidAt)}</td>
                                <td>
                                    <strong>{row.customerName}</strong>
                                    <small>{row.code}</small>
                                </td>
                                <td>
                                    {methodLabels[row.method]}
                                    <small>{row.referenceNo}</small>
                                </td>
                                <td className="numeric-column">
                                    <strong>
                                        {peso(toCentavos(row.amount))}
                                    </strong>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        );
    }

    let dialog = null;
    if (paying) {
        dialog = (
            <PaymentDialog
                reservation={paying}
                onClose={() => setPaying(null)}
                onPaid={(updated) => {
                    setPaying(null);
                    replace(updated);
                    notify(`Payment recorded for ${updated.customerName}`);
                }}
            />
        );
    }

    return (
        <div className="payments-page">
            <p className="payments-summary">
                Collected today: <strong>{peso(collected.cash)}</strong> in cash
                and <strong>{peso(collected.qrph)}</strong> by QRPh.
            </p>
            <div className="payments-detail-grid">
                <section className="page-card card payment-detail-card">
                    <header className="page-card-head">
                        <h2>To collect</h2>
                        <span className="amount-callout">{peso(owed)}</span>
                    </header>
                    {unpaidContent}
                </section>
                <section className="page-card card payment-detail-card">
                    <header className="page-card-head">
                        <h2>Payments</h2>
                    </header>
                    {historyContent}
                </section>
            </div>
            {dialog}
        </div>
    );
}
