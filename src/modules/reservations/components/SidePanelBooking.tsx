import { useState } from "react";

import type {
    BookingInput,
    BookingMode,
    FrontDeskReservation,
    PackageRecord,
} from "@/components/types/front-desk.types";
import EmptyState from "@/components/ui/EmptyState";
import Icon from "@/components/ui/Icons";

type SidePanelBookingProps = {
    mode: BookingMode;
    draft: FrontDeskReservation;
    activePackages: PackageRecord[];
    onBook: (input: BookingInput) => void;
    onCloseDraft: () => void;
    notify: (message: string, undo?: () => void) => void;
};

const timeSlots = ["09:00", "10:00", "11:00", "13:00", "14:00", "15:00", "16:00"];
const backdropOptions = ["brown", "white", "black", "gray"];

function bookingTitle(mode: BookingMode): string {
    if (mode === "walkin") {
        return "New walk-in";
    }

    return "New reservation";
}

export default function SidePanelBooking({
    mode,
    draft,
    activePackages,
    onBook,
    onCloseDraft,
    notify,
}: SidePanelBookingProps) {
    const [customerName, setCustomerName] = useState("");
    const [packageId, setPackageId] = useState(draft.packageId);
    const [time, setTime] = useState("14:00");
    const [pax, setPax] = useState(draft.pax);
    const [pets, setPets] = useState(draft.pets);
    const [occasion, setOccasion] = useState("");
    const [backdrop, setBackdrop] = useState(draft.backdrop);
    const [error, setError] = useState<string | null>(null);

    function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();

        const trimmedName = customerName.trim();
        if (!trimmedName) {
            setError("Enter the customer's name.");
            return;
        }

        const [hourPart, minutePart] = time.split(":");
        const scheduledAt = new Date(draft.scheduledAt);
        scheduledAt.setHours(Number(hourPart), Number(minutePart), 0, 0);

        let normalizedOccasion: string | null = null;
        if (occasion.trim()) {
            normalizedOccasion = occasion.trim();
        }

        onBook({
            mode,
            customerName: trimmedName,
            packageId,
            scheduledAt,
            pax,
            pets,
            occasion: normalizedOccasion,
            backdrop,
        });
    }

    let errorMessage = null;
    if (error) {
        errorMessage = <p className="field-error">{error}</p>;
    }

    let packageOptions = (
        <EmptyState
            compact
            icon="packages"
            title="No active packages"
            description="Ask an admin to reactivate a package before creating a booking."
        />
    );

    if (activePackages.length > 0) {
        packageOptions = (
            <div className="package-options">
                {activePackages.map((item) => {
                    let cardClass = "choice-card";
                    if (packageId === item.id) {
                        cardClass += " selected";
                    }

                    return (
                        <button
                            key={item.id}
                            type="button"
                            className={cardClass}
                            onClick={() => setPackageId(item.id)}
                        >
                            <strong>{item.name}</strong>
                            <span>
                                {item.sessionMin} min · ₱{item.price}
                            </span>
                        </button>
                    );
                })}
            </div>
        );
    }

    return (
        <form className="form-grid" onSubmit={handleSubmit} noValidate>
            <label className="field" htmlFor="booking-name">
                <span>Customer name</span>
                <input
                    id="booking-name"
                    value={customerName}
                    onChange={(event) => {
                        setCustomerName(event.target.value);
                        setError(null);
                    }}
                    placeholder="Juan dela Cruz"
                />
            </label>
            {errorMessage}

            <fieldset>
                <legend>Package</legend>
                {packageOptions}
            </fieldset>

            <fieldset>
                <legend>Start time</legend>
                <div className="time-grid">
                    {timeSlots.map((slot) => {
                        let slotClass = "";
                        if (time === slot) {
                            slotClass = "selected";
                        }

                        return (
                            <button
                                key={slot}
                                type="button"
                                className={slotClass}
                                onClick={() => setTime(slot)}
                            >
                                {slot}
                            </button>
                        );
                    })}
                </div>
            </fieldset>

            <div className="stepper-grid">
                <div className="stepper">
                    <div>
                        <strong>Pax</strong>
                        <small>People in the session</small>
                    </div>
                    <div>
                        <button
                            type="button"
                            disabled={pax <= 1}
                            onClick={() => setPax((value) => value - 1)}
                        >
                            −
                        </button>
                        <span>{pax}</span>
                        <button
                            type="button"
                            onClick={() => setPax((value) => value + 1)}
                        >
                            +
                        </button>
                    </div>
                </div>
                <div className="stepper">
                    <div>
                        <strong>Pets</strong>
                        <small>Counted separately from pax</small>
                    </div>
                    <div>
                        <button
                            type="button"
                            disabled={pets <= 0}
                            onClick={() => setPets((value) => value - 1)}
                        >
                            −
                        </button>
                        <span>{pets}</span>
                        <button
                            type="button"
                            onClick={() => setPets((value) => value + 1)}
                        >
                            +
                        </button>
                    </div>
                </div>
            </div>

            <fieldset>
                <legend>Backdrop</legend>
                <div className="chip-row">
                    {backdropOptions.map((color) => {
                        let chipClass = "color-chip";
                        if (backdrop === color) {
                            chipClass += " selected";
                        }

                        return (
                            <button
                                key={color}
                                type="button"
                                className={chipClass}
                                onClick={() => setBackdrop(color)}
                            >
                                <span className={`swatch ${color}`} />
                                {color}
                            </button>
                        );
                    })}
                </div>
            </fieldset>

            <label className="field" htmlFor="booking-occasion">
                <span>Occasion (optional)</span>
                <input
                    id="booking-occasion"
                    value={occasion}
                    onChange={(event) => setOccasion(event.target.value)}
                    placeholder="Birthday"
                />
            </label>

            <div className="panel-actions">
                <button
                    type="submit"
                    className="button primary full"
                    disabled={activePackages.length === 0}
                >
                    <Icon name="check" />
                    {bookingTitle(mode)}
                </button>
                <button
                    type="button"
                    className="button secondary full"
                    onClick={() => {
                        onCloseDraft();
                        notify("Booking cancelled");
                    }}
                >
                    Back to details
                </button>
            </div>
        </form>
    );
}
