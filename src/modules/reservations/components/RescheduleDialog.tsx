"use client";

import { useState, type FormEvent } from "react";

import Modal, { FormError } from "@/components/ui/Modal";
import { toStudioDate } from "@/db/studio-schedule";
import { formatDateTime } from "@/lib/format";
import { useAction } from "@/lib/use-action";
import type { ReservationReadDTO } from "@/schemas";

import { rescheduleReservationAction } from "../reservation.actions";
import StartTimePicker from "./StartTimePicker";

type RescheduleDialogProps = {
    reservation: ReservationReadDTO;
    onClose: () => void;
    onSaved: (reservation: ReservationReadDTO) => void;
};

export default function RescheduleDialog({
    reservation,
    onClose,
    onSaved,
}: RescheduleDialogProps) {
    const today = toStudioDate(new Date());
    const [date, setDate] = useState(today);
    const [startTime, setStartTime] = useState<string | null>(null);
    const [reloads, setReloads] = useState(0);
    const { busy, error, run, setError } =
        useAction<ReservationReadDTO>(onSaved, () => {
            // The slot may have just been taken, so show the open hours again.
            setStartTime(null);
            setReloads((count) => count + 1);
        });

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!startTime) {
            setError("Pick a start time.");
            return;
        }
        void run(() =>
            rescheduleReservationAction(reservation.id, { date, startTime }),
        );
    }

    let submitText = "Reschedule";
    if (busy) {
        submitText = "Saving…";
    }

    return (
        <Modal
            title="Reschedule"
            description={`${reservation.customerName} is reserved for ${formatDateTime(reservation.scheduledAt)}.`}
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
                        <label htmlFor="reschedule-date">New date</label>
                        <input
                            id="reschedule-date"
                            type="date"
                            min={today}
                            value={date}
                            disabled={busy}
                            onChange={(event) => {
                                setDate(event.target.value);
                                setStartTime(null);
                            }}
                        />
                    </div>
                    <fieldset>
                        <legend>New start time</legend>
                        <StartTimePicker
                            kind="scheduled"
                            date={date}
                            value={startTime}
                            disabled={busy}
                            reloads={reloads}
                            onChange={setStartTime}
                        />
                    </fieldset>
                    <FormError message={error} />
                </div>
                <div className="modal-footer">
                    <button
                        type="button"
                        className="button secondary"
                        disabled={busy}
                        onClick={onClose}
                    >
                        Keep current time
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
