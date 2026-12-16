"use client";

import { useFrontDesk } from "@/components/shell/useFrontDesk";
import {
    paidCentavosOf,
    peso,
    toCentavos,
    totalCentavosOf,
} from "@/components/types/currency.types";
import type { FrontDeskReservation } from "@/components/types/front-desk.types";
import EmptyState from "@/components/ui/EmptyState";
import PageSkeleton from "@/components/ui/PageSkeleton";
import { formatDateTime } from "@/lib/format";

type PaymentRow = {
    id: string;
    code: string;
    customerName: string;
    method: "cash" | "qrph";
    amount: string;
    referenceNo: string | null;
    paidAt: Date;
};

export default function PaymentsView() {
    const state = useFrontDesk();

    if (state.isLoading) {
        return <PageSkeleton page="Payments" />;
    }

    const reservations = state.reservations;
    const onOpenPayment = state.openPayment;

    let totalCollected = 0;
    let outstanding = 0;
    let paidBookings = 0;
    let openBalances = 0;
    const balanceReservations: FrontDeskReservation[] = [];
    const paymentRows: PaymentRow[] = [];

    for (const reservation of reservations) {
        const total = totalCentavosOf(reservation);
        const paid = paidCentavosOf(reservation);
        const balance = total - paid;

        totalCollected += paid;

        for (const payment of reservation.payments) {
            paymentRows.push({
                id: payment.id,
                code: reservation.code,
                customerName: reservation.customerName,
                method: payment.method,
                amount: payment.amount,
                referenceNo: payment.referenceNo,
                paidAt: payment.paidAt,
            });
        }

        if (
            reservation.status === "cancelled" ||
            reservation.status === "no_show"
        ) {
            continue;
        }

        if (balance <= 0) {
            paidBookings += 1;
        } else {
            outstanding += balance;
            openBalances += 1;
            balanceReservations.push(reservation);
        }
    }

    let balancesContent = (
        <EmptyState
            icon="check"
            title="All balances are settled"
            description="Reservations with an outstanding balance will appear here."
        />
    );

    if (balanceReservations.length > 0) {
        balancesContent = (
            <div className="balances-list">
                {balanceReservations.map((reservation) => {
                    const balance =
                        totalCentavosOf(reservation) -
                        paidCentavosOf(reservation);
                    return (
                        <div key={reservation.code} className="balance-row">
                            <div className="balance-identity">
                                <strong>{reservation.code}</strong>
                                <span>{reservation.customerName}</span>
                            </div>
                            <div className="balance-amounts">
                                <span>
                                    Balance <strong>{peso(balance)}</strong>
                                </span>
                            </div>
                            <button
                                type="button"
                                className="table-button primary-small"
                                onClick={() => onOpenPayment(reservation)}
                            >
                                Record payment
                            </button>
                        </div>
                    );
                })}
            </div>
        );
    }

    paymentRows.sort((left, right) => {
        return right.paidAt.getTime() - left.paidAt.getTime();
    });

    let paymentsContent = (
        <EmptyState
            icon="payments"
            title="No payments recorded"
            description="Cash and QRPh payments will appear here once they are recorded."
        />
    );

    if (paymentRows.length > 0) {
        paymentsContent = (
            <div className="payments-scroll">
                <table className="payments-compact-table">
                    <thead>
                        <tr>
                            <th>Code</th>
                            <th>Customer</th>
                            <th>Method</th>
                            <th>Reference</th>
                            <th>Paid at</th>
                            <th className="numeric-column">Amount</th>
                        </tr>
                    </thead>
                    <tbody>
                        {paymentRows.map((row) => (
                            <tr key={row.id}>
                                <td>
                                    <span className="code">{row.code}</span>
                                </td>
                                <td>{row.customerName}</td>
                                <td>
                                    <span
                                        className={`payment-method-chip ${row.method}`}
                                    >
                                        {row.method.toUpperCase()}
                                    </span>
                                </td>
                                <td>{row.referenceNo ?? "—"}</td>
                                <td>{formatDateTime(row.paidAt)}</td>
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

    return (
        <div className="payments-page">
            <div className="stats-grid">
                <div className="stat-card">
                    <span>Total collected</span>
                    <strong>{peso(totalCollected)}</strong>
                    <small>Across all active reservations</small>
                </div>
                <div className="stat-card">
                    <span>Outstanding balance</span>
                    <strong>{peso(outstanding)}</strong>
                    <small>{openBalances} reservations with a balance</small>
                </div>
                <div className="stat-card">
                    <span>Paid bookings</span>
                    <strong>{paidBookings}</strong>
                    <small>Reservations settled in full</small>
                </div>
                <div className="stat-card">
                    <span>Payments recorded</span>
                    <strong>{paymentRows.length}</strong>
                    <small>Cash and QRPh entries</small>
                </div>
            </div>

            <div className="payments-detail-grid">
                <section className="page-card card payment-detail-card">
                    <header className="page-card-head">
                        <div>
                            <h2>Outstanding balances</h2>
                            <p>Reservations that still need payment.</p>
                        </div>
                        <span className="amount-callout">{peso(outstanding)}</span>
                    </header>
                    {balancesContent}
                </section>

                <section className="page-card card payment-detail-card">
                    <header className="page-card-head">
                        <div>
                            <h2>Recorded payments</h2>
                            <p>Latest cash and QRPh payments.</p>
                        </div>
                    </header>
                    {paymentsContent}
                </section>
            </div>
        </div>
    );
}
