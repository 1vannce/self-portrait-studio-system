import { useState } from "react";

import type { FrontDeskReservation } from "@/components/types/front-desk.types";

type SidePanelRescheduleProps = {
    reservation: FrontDeskReservation;
    onChange: (reservation: FrontDeskReservation) => void;
    onPanel: (panel: "details") => void;
    notify: (message: string, undo?: () => void) => void;
};

function inputValue(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    const hour = String(date.getHours()).padStart(2, "0");
    const minute = String(date.getMinutes()).padStart(2, "0");
    return `${year}-${month}-${day}T${hour}:${minute}`;
}

export default function SidePanelReschedule({
    reservation,
    onChange,
    onPanel,
    notify,
}: SidePanelRescheduleProps) {
    const [value, setValue] = useState(inputValue(reservation.scheduledAt));

    function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();

        const nextDate = new Date(value);
        if (Number.isNaN(nextDate.getTime())) {
            return;
        }

        onChange({ ...reservation, scheduledAt: nextDate });
        onPanel("details");
        notify(`Reservation moved to ${nextDate.toLocaleString()}`);
    }

    return (
        <form className="form-grid" onSubmit={handleSubmit}>
            <label className="field" htmlFor="reschedule-time">
                <span>New schedule</span>
                <input
                    id="reschedule-time"
                    type="datetime-local"
                    value={value}
                    onChange={(event) => setValue(event.target.value)}
                />
            </label>
            <div className="panel-actions">
                <button type="submit" className="button primary full">
                    Save new schedule
                </button>
                <button
                    type="button"
                    className="button secondary full"
                    onClick={() => onPanel("details")}
                >
                    Back to details
                </button>
            </div>
        </form>
    );
}
