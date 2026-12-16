import { useState } from "react";

import {
    paidCentavosOf,
    peso,
    toCentavos,
    totalCentavosOf,
} from "@/components/types/currency.types";

import type {
    FrontDeskReservation,
    PaymentInput,
} from "@/components/types/front-desk.types";

type SidePanelPaymentProps = {
    reservation: FrontDeskReservation;
    onPayment: (payment: PaymentInput) => void;
    onPanel: (panel: "bill") => void;
};

function methodCardClass(isSelected: boolean): string {
    if (isSelected) {
        return "choice-card selected";
    }

    return "choice-card";
}

export default function SidePanelPayment({
    reservation,
    onPayment,
    onPanel,
}: SidePanelPaymentProps) {
    const total = totalCentavosOf(reservation);
    const paid = paidCentavosOf(reservation);
    const balance = total - paid;
    const [method, setMethod] = useState<"cash" | "qrph">("cash");
    const [amount, setAmount] = useState((balance / 100).toFixed(2));
    const [referenceNo, setReferenceNo] = useState("");
    const [error, setError] = useState<string | null>(null);

    function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();

        const centavos = toCentavos(amount);
        if (centavos <= 0) {
            setError("Enter an amount greater than zero.");
            return;
        }

        if (centavos > balance) {
            setError("Amount cannot be more than the remaining balance.");
            return;
        }

        if (method === "qrph" && !referenceNo.trim()) {
            setError("Enter the QRPh reference number.");
            return;
        }

        let normalizedReference: string | null = null;
        if (referenceNo.trim()) {
            normalizedReference = referenceNo.trim();
        }

        onPayment({
            method,
            amount: (centavos / 100).toFixed(2),
            referenceNo: normalizedReference,
        });
    }

    let referenceField = null;
    if (method === "qrph") {
        referenceField = (
            <label className="field" htmlFor="payment-reference">
                <span>QRPh reference number</span>
                <input
                    id="payment-reference"
                    value={referenceNo}
                    onChange={(event) => {
                        setReferenceNo(event.target.value);
                        setError(null);
                    }}
                    placeholder="QRPH-20261215-0001"
                />
            </label>
        );
    }

    let errorMessage = null;
    if (error) {
        errorMessage = <p className="field-error">{error}</p>;
    }

    return (
        <form className="form-grid" onSubmit={handleSubmit} noValidate>
            <div className="balance-card">
                <span>Remaining balance</span>
                <strong>{peso(balance)}</strong>
                <small>
                    Total {peso(total)} · Paid {peso(paid)}
                </small>
            </div>

            <fieldset>
                <legend>Payment method</legend>
                <div className="package-options">
                    <button
                        type="button"
                        className={methodCardClass(method === "cash")}
                        onClick={() => {
                            setMethod("cash");
                            setError(null);
                        }}
                    >
                        <strong>Cash</strong>
                        <span>Counter payment</span>
                    </button>
                    <button
                        type="button"
                        className={methodCardClass(method === "qrph")}
                        onClick={() => {
                            setMethod("qrph");
                            setError(null);
                        }}
                    >
                        <strong>QRPh</strong>
                        <span>Scan-to-pay transfer</span>
                    </button>
                </div>
            </fieldset>

            <label className="field" htmlFor="payment-amount">
                <span>Amount</span>
                <input
                    id="payment-amount"
                    inputMode="decimal"
                    value={amount}
                    onChange={(event) => {
                        setAmount(event.target.value);
                        setError(null);
                    }}
                />
            </label>
            {referenceField}
            {errorMessage}

            <div className="panel-actions">
                <button type="submit" className="button primary full">
                    Record payment
                </button>
                <button
                    type="button"
                    className="button secondary full"
                    onClick={() => onPanel("bill")}
                >
                    View bill
                </button>
            </div>
        </form>
    );
}
