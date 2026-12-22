"use client";

import { useEffect, useState, type FormEvent } from "react";

import type { BookingMode } from "@/components/types/front-desk.types";
import { peso, toCentavos } from "@/components/types/currency.types";
import Modal, { FormError } from "@/components/ui/Modal";
import QuantityStepper from "@/components/ui/QuantityStepper";
import { toStudioDate } from "@/db/studio-schedule";
import { useAction } from "@/lib/use-action";
import {
    BACKDROP_COLORS,
    checkGroupSize,
    countExtraGuests,
    EXTRA_ADDON_UNITS,
    type Guests,
} from "@/modules/booking/booking.rules";
import type { ReservationReadDTO, ResponsePackageDTO } from "@/schemas";

import {
    createStaffReservationAction,
    getBookingOptionsAction,
    type BookingOptions,
} from "../reservation.actions";
import StartTimePicker from "./StartTimePicker";

type NewReservationDialogProps = {
    mode: BookingMode;
    onClose: () => void;
    onCreated: (reservation: ReservationReadDTO) => void;
};

const modeCopy = {
    walkin: {
        kind: "walk_in",
        title: "Add walk-in",
        description: "The customer is here. They are checked in right away.",
        submit: "Add walk-in",
    },
    reservation: {
        kind: "scheduled",
        title: "New reservation",
        description: "Reserve a session for a customer who called or messaged.",
        submit: "Create reservation",
    },
} as const;

const stepperClasses = {
    row: "stepper",
    control: "stepper-control",
};

const guestFields: { key: keyof Guests; label: string; hint: string }[] = [
    { key: "adults", label: "Adults", hint: "13 and older" },
    { key: "children", label: "Kids", hint: "6 to 12" },
    { key: "toddlers", label: "Toddlers", hint: "5 and under, free" },
    { key: "pets", label: "Pets", hint: "First 2 are free" },
];

/** What the session will cost before overtime. The server prices it again. */
function estimateCentavos(
    pack: ResponsePackageDTO,
    guests: Guests,
    addons: BookingOptions["addons"],
    quantities: Record<string, number>,
): number {
    const extras = countExtraGuests(guests, pack);
    const extraByUnit: Record<string, number> = {
        [EXTRA_ADDON_UNITS.adult]: extras.extraAdults,
        [EXTRA_ADDON_UNITS.child]: extras.extraChildren,
        [EXTRA_ADDON_UNITS.pet]: extras.extraPets,
    };
    let total = toCentavos(pack.price ?? "0");
    for (const addon of addons) {
        const quantity = extraByUnit[addon.unit] ?? quantities[addon.id] ?? 0;
        total += toCentavos(addon.price) * quantity;
    }
    return total;
}

export default function NewReservationDialog({
    mode,
    onClose,
    onCreated,
}: NewReservationDialogProps) {
    const copy = modeCopy[mode];
    const today = toStudioDate(new Date());
    const [options, setOptions] = useState<BookingOptions | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [fullName, setFullName] = useState("");
    const [email, setEmail] = useState("");
    const [mobile, setMobile] = useState("");
    const [packageId, setPackageId] = useState("");
    const [date, setDate] = useState(today);
    const [startTime, setStartTime] = useState<string | null>(null);
    const [reloads, setReloads] = useState(0);
    const [guests, setGuests] = useState<Guests>({
        adults: 1,
        children: 0,
        toddlers: 0,
        pets: 0,
    });
    const [backdrop, setBackdrop] = useState<string>(BACKDROP_COLORS[0]);
    const [occasion, setOccasion] = useState("");
    const [quantities, setQuantities] = useState<Record<string, number>>({});
    const { busy, error, fieldErrors, run, setError } =
        useAction<ReservationReadDTO>(onCreated, () => {
            // The slot may have just been taken, so show the open hours again.
            setStartTime(null);
            setReloads((count) => count + 1);
        });

    useEffect(() => {
        let active = true;

        async function load() {
            try {
                const result = await getBookingOptionsAction();
                if (!active) {
                    return;
                }
                if (result.success) {
                    setOptions(result.data);
                    setPackageId(result.data.packages[0]?.id ?? "");
                    return;
                }
                setLoadError(result.error);
            } catch {
                if (active) {
                    setLoadError("Unable to load packages. Please try again.");
                }
            }
        }

        void load();
        return () => {
            active = false;
        };
    }, []);

    const packages = options?.packages ?? [];
    const addons = options?.addons ?? [];
    const pack = packages.find((item) => item.id === packageId);
    const extraUnits: string[] = Object.values(EXTRA_ADDON_UNITS);
    const optionalAddons = addons.filter(
        (addon) => !extraUnits.includes(addon.unit),
    );

    let sizeProblem: string | null = null;
    let total = 0;
    if (pack) {
        sizeProblem = checkGroupSize(guests, pack);
        total = estimateCentavos(pack, guests, addons, quantities);
    }

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!pack) {
            setError("Choose a package.");
            return;
        }
        if (sizeProblem) {
            setError(sizeProblem);
            return;
        }
        if (!startTime) {
            setError("Pick a start time.");
            return;
        }

        const chosenAddons = optionalAddons
            .map((addon) => ({
                addonId: addon.id,
                quantity: quantities[addon.id] ?? 0,
            }))
            .filter((line) => line.quantity > 0);

        void run(() =>
            createStaffReservationAction({
                kind: copy.kind,
                packageId: pack.id,
                date,
                startTime,
                fullName,
                email: email.trim(),
                mobile: mobile.trim() || undefined,
                guests,
                backdrops: [backdrop],
                occasion: occasion.trim() || null,
                addons: chosenAddons,
            }),
        );
    }

    let dateField = null;
    if (mode === "reservation") {
        dateField = (
            <div className="field">
                <label htmlFor="new-date">Date</label>
                <input
                    id="new-date"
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
        );
    }

    let packageField = <p className="field-hint">Loading packages…</p>;
    if (loadError) {
        packageField = <p className="field-error">{loadError}</p>;
    } else if (options && packages.length === 0) {
        packageField = (
            <p className="field-hint">
                No package can be reserved. Ask an admin to reactivate one.
            </p>
        );
    } else if (options) {
        packageField = (
            <div className="package-options">
                {packages.map((item) => {
                    let className = "choice-card";
                    if (item.id === packageId) {
                        className = "choice-card selected";
                    }
                    return (
                        <button
                            key={item.id}
                            type="button"
                            className={className}
                            aria-pressed={item.id === packageId}
                            disabled={busy}
                            onClick={() => setPackageId(item.id)}
                        >
                            <strong>{item.name}</strong>
                            <span>{peso(toCentavos(item.price ?? "0"))}</span>
                            <span>
                                {item.sessionMin} minutes, {item.includedPax}{" "}
                                people included
                            </span>
                        </button>
                    );
                })}
            </div>
        );
    }

    let sizeError = null;
    if (sizeProblem) {
        sizeError = (
            <p className="field-error" role="alert">
                {sizeProblem}
            </p>
        );
    }

    let addonFieldset = null;
    if (optionalAddons.length > 0) {
        addonFieldset = (
            <fieldset>
                <legend>Add-ons (optional)</legend>
                <div className="stepper-grid">
                    {optionalAddons.map((addon) => {
                        let max = 1;
                        if (addon.allowsQuantity) {
                            max = 20;
                        }
                        return (
                            <QuantityStepper
                                key={addon.id}
                                label={addon.name}
                                description={peso(toCentavos(addon.price))}
                                value={quantities[addon.id] ?? 0}
                                max={max}
                                classNames={stepperClasses}
                                onChange={(quantity) =>
                                    setQuantities((current) => ({
                                        ...current,
                                        [addon.id]: quantity,
                                    }))
                                }
                            />
                        );
                    })}
                </div>
            </fieldset>
        );
    }

    let submitText: string = copy.submit;
    if (busy) {
        submitText = "Saving…";
    }

    return (
        <Modal
            title={copy.title}
            description={copy.description}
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
                        <label htmlFor="new-name">Customer name</label>
                        <input
                            id="new-name"
                            autoFocus
                            autoComplete="off"
                            maxLength={150}
                            value={fullName}
                            disabled={busy}
                            aria-invalid={fieldErrors.fullName !== undefined}
                            aria-describedby="new-name-error"
                            onChange={(event) => setFullName(event.target.value)}
                        />
                        <FieldError
                            id="new-name-error"
                            errors={fieldErrors.fullName}
                        />
                    </div>
                    <div className="addon-editor-row">
                        <div className="field">
                            <label htmlFor="new-email">Email</label>
                            <input
                                id="new-email"
                                type="email"
                                autoComplete="off"
                                value={email}
                                disabled={busy}
                                aria-invalid={fieldErrors.email !== undefined}
                                aria-describedby="new-email-error"
                                onChange={(event) => setEmail(event.target.value)}
                            />
                            <FieldError
                                id="new-email-error"
                                errors={fieldErrors.email}
                            />
                        </div>
                        <div className="field">
                            <label htmlFor="new-mobile">Mobile (optional)</label>
                            <input
                                id="new-mobile"
                                type="tel"
                                autoComplete="off"
                                value={mobile}
                                disabled={busy}
                                aria-invalid={fieldErrors.mobile !== undefined}
                                aria-describedby="new-mobile-error"
                                onChange={(event) =>
                                    setMobile(event.target.value)
                                }
                            />
                            <FieldError
                                id="new-mobile-error"
                                errors={fieldErrors.mobile}
                            />
                        </div>
                    </div>

                    <fieldset>
                        <legend>Package</legend>
                        {packageField}
                    </fieldset>

                    {dateField}
                    <fieldset>
                        <legend>Start time</legend>
                        <StartTimePicker
                            kind={copy.kind}
                            date={date}
                            value={startTime}
                            disabled={busy}
                            reloads={reloads}
                            onChange={setStartTime}
                        />
                    </fieldset>

                    <fieldset>
                        <legend>Who is in the session</legend>
                        <div className="stepper-grid">
                            {guestFields.map((field) => (
                                <QuantityStepper
                                    key={field.key}
                                    label={field.label}
                                    description={field.hint}
                                    value={guests[field.key]}
                                    classNames={stepperClasses}
                                    onChange={(count) =>
                                        setGuests((current) => ({
                                            ...current,
                                            [field.key]: count,
                                        }))
                                    }
                                />
                            ))}
                        </div>
                        {sizeError}
                    </fieldset>

                    <fieldset>
                        <legend>Backdrop</legend>
                        <div className="chip-row">
                            {BACKDROP_COLORS.map((color) => {
                                let className = "color-chip";
                                if (color === backdrop) {
                                    className = "color-chip selected";
                                }
                                return (
                                    <button
                                        key={color}
                                        type="button"
                                        className={className}
                                        aria-pressed={color === backdrop}
                                        disabled={busy}
                                        onClick={() => setBackdrop(color)}
                                    >
                                        <span className={`swatch ${color}`} />
                                        {color}
                                    </button>
                                );
                            })}
                        </div>
                    </fieldset>

                    {addonFieldset}

                    <div className="field">
                        <label htmlFor="new-occasion">Occasion (optional)</label>
                        <input
                            id="new-occasion"
                            maxLength={100}
                            value={occasion}
                            disabled={busy}
                            onChange={(event) => setOccasion(event.target.value)}
                        />
                    </div>
                    <FormError message={error} />
                </div>
                <div className="modal-footer">
                    <p className="modal-total">
                        Total before overtime <strong>{peso(total)}</strong>
                    </p>
                    <button
                        type="submit"
                        className="button primary"
                        disabled={busy || !pack}
                        aria-busy={busy}
                    >
                        {submitText}
                    </button>
                </div>
            </form>
        </Modal>
    );
}

function FieldError({ id, errors }: { id: string; errors?: string[] }) {
    if (!errors) {
        return null;
    }
    return (
        <p className="field-error" id={id}>
            {errors[0]}
        </p>
    );
}
