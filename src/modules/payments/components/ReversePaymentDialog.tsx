"use client";

import { useState, type FormEvent } from "react";

import { peso, toCentavos } from "@/components/types/currency.types";
import Modal, { FormError } from "@/components/ui/Modal";
import { formatDateTime } from "@/lib/format";
import { useAction } from "@/lib/use-action";
import type { ReservationReadDTO } from "@/schemas";

import { reversePaymentAction } from "../payment.actions";
import { methodLabels, type PaymentRow } from "./payment-row";

type ReversePaymentDialogProps = {
    payment: PaymentRow;
    onClose: () => void;
    onReversed: (reservation: ReservationReadDTO) => void;
    /** Someone changed the payment first, so the list is out of date. */
    onConflict: () => void;
};

export default function ReversePaymentDialog({
    payment,
    onClose,
    onReversed,
    onConflict,
}: ReversePaymentDialogProps) {
    const [reason, setReason] = useState("");
    const { busy, error, fieldErrors, run } = useAction<ReservationReadDTO>(
        onReversed,
        onConflict,
    );

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        void run(() =>
            reversePaymentAction({
                paymentId: payment.id,
                reason: reason.trim(),
            }),
        );
    }

    let submitText = "Reverse payment";
    if (busy) {
        submitText = "Saving…";
    }

    return (
        <Modal
            title="Reverse payment?"
            description={`${payment.customerName}, ${payment.code}`}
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
                        {methodLabels[payment.method]},{" "}
                        {formatDateTime(payment.paidAt)}{" "}
                        <strong>{peso(toCentavos(payment.amount))}</strong>
                    </p>
                    <div className="field">
                        <label htmlFor="reversal-reason">
                            Why is this payment wrong?
                        </label>
                        <textarea
                            id="reversal-reason"
                            autoFocus
                            rows={3}
                            maxLength={300}
                            value={reason}
                            disabled={busy}
                            aria-invalid={fieldErrors.reason !== undefined}
                            onChange={(event) => setReason(event.target.value)}
                        />
                    </div>
                    <p className="field-hint">
                        The payment stays on the list as reversed, and its
                        amount goes back to the balance. This cannot be undone
                        and does not return money to the customer. Record the
                        right payment after this.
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
                        Keep payment
                    </button>
                    <button
                        type="submit"
                        className="button danger"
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
