import type { FrontDeskReservation } from "@/components/types/front-desk.types";
import PaymentBadge from "@/components/ui/PaymentBadge";
import {
    paidCentavosOf,
    peso,
    toCentavos,
    totalCentavosOf,
} from "@/components/types/currency.types";
import { formatDateTime } from "@/lib/format";

type SidePanelBillProps = {
    reservation: FrontDeskReservation;
    onPanel: (panel: "payment") => void;
    notify: (message: string, undo?: () => void) => void;
};

export default function SidePanelBill({
    reservation,
    onPanel,
    notify,
}: SidePanelBillProps) {
    const total = totalCentavosOf(reservation);
    const paid = paidCentavosOf(reservation);
    const balance = total - paid;

    let paymentList = (
        <p className="empty-small">No payments recorded yet.</p>
    );

    if (reservation.payments.length > 0) {
        paymentList = (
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
                                    {peso(toCentavos(payment.amount))}
                                </strong>
                                <span>
                                    {payment.method.toUpperCase()} ·{" "}
                                    {formatDateTime(payment.paidAt)}
                                    {reference}
                                </span>
                            </div>
                        </div>
                    );
                })}
            </div>
        );
    }

    let paymentButton = null;
    if (balance > 0) {
        paymentButton = (
            <button
                type="button"
                className="button primary full"
                onClick={() => onPanel("payment")}
            >
                Record payment
            </button>
        );
    }

    let overtimeRow = null;
    if (reservation.overtimeCharge !== "0.00") {
        overtimeRow = (
            <div>
                <span>Overtime</span>
                <strong>{peso(toCentavos(reservation.overtimeCharge))}</strong>
            </div>
        );
    }

    return (
        <div className="receipt">
            <PaymentBadge reservation={reservation} />
            <div className="receipt-table">
                <div>
                    <span>{reservation.packageName}</span>
                    <strong>{peso(toCentavos(reservation.packagePrice))}</strong>
                </div>
                {reservation.addOns.map((item) => (
                    <div key={item.id}>
                        <span>
                            {item.name} ×{item.quantity}
                        </span>
                        <strong>
                            {peso(toCentavos(item.unitPrice) * item.quantity)}
                        </strong>
                    </div>
                ))}
                {overtimeRow}
                <div className="receipt-total">
                    <strong>Total</strong>
                    <strong>{peso(total)}</strong>
                </div>
            </div>
            <h3>Payments</h3>
            {paymentList}
            <div className="receipt-balance">
                <span>Balance</span>
                <strong>{peso(balance)}</strong>
            </div>
            <div className="panel-actions">
                {paymentButton}
                <button
                    type="button"
                    className="button secondary full"
                    onClick={() => notify("Receipt ready to print")}
                >
                    Print receipt
                </button>
            </div>
        </div>
    );
}
