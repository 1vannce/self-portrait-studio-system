"use client";

import { useState, type FormEvent } from "react";

import Modal, { FormError } from "@/components/ui/Modal";
import { toStudioDate } from "@/db/studio-schedule";
import { useAction } from "@/lib/use-action";
import type { ResponseBlockedDateDTO } from "@/schemas";

import { blockDateAction } from "../blocked-dates.actions";

type BlockDateDialogProps = {
    onClose: () => void;
    onBlocked: (blocked: ResponseBlockedDateDTO) => void;
    /** Runs when someone else already blocked the date. */
    onConflict: () => void;
};

export default function BlockDateDialog({
    onClose,
    onBlocked,
    onConflict,
}: BlockDateDialogProps) {
    const [date, setDate] = useState("");
    const [reason, setReason] = useState("");
    const { busy, error, fieldErrors, run, setError } =
        useAction<ResponseBlockedDateDTO>(onBlocked, onConflict);

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!date) {
            setError("Pick a date.");
            return;
        }
        void run(() => blockDateAction({ date, reason }));
    }

    let submitText = "Block date";
    if (busy) {
        submitText = "Saving…";
    }

    return (
        <Modal
            title="Block a date"
            description="Customers and staff cannot book a blocked date. Reservations already on it stay until staff move them."
            busy={busy}
            onClose={onClose}
        >
            <form
                className="addon-editor-form"
                onSubmit={handleSubmit}
                noValidate
            >
                <div className="modal-content addon-editor-content form-grid">
                    <div className="field">
                        <label htmlFor="blocked-date">Date</label>
                        <input
                            id="blocked-date"
                            type="date"
                            autoFocus
                            min={toStudioDate(new Date())}
                            value={date}
                            disabled={busy}
                            aria-invalid={fieldErrors.date !== undefined}
                            onChange={(event) => setDate(event.target.value)}
                        />
                    </div>
                    <div className="field">
                        <label htmlFor="blocked-date-reason">Reason</label>
                        <input
                            id="blocked-date-reason"
                            type="text"
                            autoComplete="off"
                            placeholder="Public holiday, team event"
                            maxLength={100}
                            value={reason}
                            disabled={busy}
                            aria-invalid={fieldErrors.reason !== undefined}
                            onChange={(event) => setReason(event.target.value)}
                        />
                    </div>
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
