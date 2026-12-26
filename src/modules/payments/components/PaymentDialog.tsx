"use client";

import { useState, type FormEvent } from "react";

import {
    paidCentavosOf,
    peso,
    totalCentavosOf,
} from "@/components/types/currency.types";
import Modal, { FormError } from "@/components/ui/Modal";
import { useAction } from "@/lib/use-action";
import type { RecordPaymentDTO, ReservationReadDTO } from "@/schemas";

import { recordPaymentAction } from "../payment.actions";

type PaymentDialogProps = {
    reservation: ReservationReadDTO;
    onClose: () => void;
    onPaid: (reservation: ReservationReadDTO) => void;
};

const methods: { value: RecordPaymentDTO["method"]; label: string }[] = [
    { value: "cash", label: "Cash" },
    { value: "qrph", label: "QRPh" },
];

export default function PaymentDialog({
    reservation,
    onClose,
    onPaid,
}: PaymentDialogProps) {
    const balance = totalCentavosOf(reservation) - paidCentavosOf(reservation);
    // Kept from when the dialog opened. The list refreshes behind it, and a retry
    // sent with the refreshed balance would save the same payment twice.
    const [expectedBalance] = useState((balance / 100).toFixed(2));
    const [method, setMethod] = useState<RecordPaymentDTO["method"]>("cash");
    const [amount, setAmount] = useState((balance / 100).toFixed(2));
    const [referenceNo, setReferenceNo] = useState("");
    const { busy, error, fieldErrors, run } =
        useAction<ReservationReadDTO>(onPaid);

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const payment: RecordPaymentDTO = {
            reservationId: reservation.id,
            method,
            amount: amount.trim(),
            expectedBalance,
        };
        if (method === "qrph" && referenceNo.trim()) {
            payment.referenceNo = referenceNo.trim();
        }
        void run(() => recordPaymentAction(payment));
    }

    let referenceField = null;
    if (method === "qrph") {
        referenceField = (
            <div className="field">
                <label htmlFor="payment-reference">QRPh reference number</label>
                <input
                    id="payment-reference"
                    autoComplete="off"
                    maxLength={120}
                    value={referenceNo}
                    disabled={busy}
                    aria-invalid={fieldErrors.referenceNo !== undefined}
                    onChange={(event) => setReferenceNo(event.target.value)}
                />
            </div>
        );
    }

    let submitText = "Record payment";
    if (busy) {
        submitText = "Saving…";
    }

    return (
        <Modal
            title="Record payment"
            description={`${reservation.customerName}, ${reservation.code}`}
            busy={busy}
            onClose={onClose}
        >
            <form
                className="addon-editor-form"
                onSubmit={handleSubmit}
                noValidate
            >
                <div className="modal-content addon-editor-content form-grid">
                    <p className="modal-total">
                        Balance <strong>{peso(balance)}</strong>
                    </p>
                    <div className="field">
                        <label htmlFor="payment-amount">Amount received (₱)</label>
                        <input
                            id="payment-amount"
                            autoFocus
                            inputMode="decimal"
                            autoComplete="off"
                            value={amount}
                            disabled={busy}
                            aria-invalid={fieldErrors.amount !== undefined}
                            onChange={(event) => setAmount(event.target.value)}
                        />
                    </div>
                    <fieldset>
                        <legend>Method</legend>
                        <div className="chip-row">
                            {methods.map((item) => {
                                let className = "color-chip";
                                if (item.value === method) {
                                    className = "color-chip selected";
                                }
                                return (
                                    <button
                                        key={item.value}
                                        type="button"
                                        className={className}
                                        aria-pressed={item.value === method}
                                        disabled={busy}
                                        onClick={() => setMethod(item.value)}
                                    >
                                        {item.label}
                                    </button>
                                );
                            })}
                        </div>
                    </fieldset>
                    {referenceField}
                    <p className="field-hint">
                        A recorded payment cannot be changed or deleted. An admin
                        can reverse one recorded by mistake.
                    </p>
                    <FormError message={error} />
                </div>
                <div className="modal-footer">
                    <button
                        type="button"
                        className="button secondary"
                        disabled={busy}
                        onClick={onClose}
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        className="button primary"
                        disabled={busy}
                        aria-busy={busy}
                    >
                        {submitText}
                    </button>
                </div>
            </form>
        </Modal>
    );
}
