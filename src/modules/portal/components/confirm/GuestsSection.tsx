"use client";

import QuantityStepper from "@/components/ui/QuantityStepper";

import { formatPeso } from "../../portal.pricing";
import type {
    CountKey,
    PortalGuestCounts,
    PortalPackage,
} from "../../portal.types";
import { cx } from "../../portal.utils";
import styles from "../../portal.module.css";

const MAX_IN_FRAME = 8;

const stepperClassNames = {
    row: styles.stepperRow,
    copy: styles.stepperCopy,
    label: styles.stepperLabel,
    description: styles.stepperDescription,
    control: styles.stepper,
    button: styles.stepperButton,
    value: styles.stepperValue,
};

type GuestsSectionProps = {
    pack: PortalPackage;
    guests: PortalGuestCounts;
    onChange: (guests: PortalGuestCounts) => void;
};

export default function GuestsSection({
    pack,
    guests,
    onChange,
}: GuestsSectionProps) {
    const inFrame = guests.adults + guests.children + guests.toddlers;
    const full = inFrame >= MAX_IN_FRAME;

    function setCount(key: CountKey, value: number) {
        if (key !== "pets" && value + inFrame - guests[key] > MAX_IN_FRAME) {
            return;
        }
        onChange({ ...guests, [key]: value });
    }

    return (
        <section className={styles.formSection}>
            <div className={styles.titleRow}>
                <div>
                    <p className={styles.eyebrow}>Your group</p>
                    <h2>Who’s joining?</h2>
                </div>
                <span
                    className={cx(styles.framePill, full && styles.full)}
                >
                    {inFrame} of {MAX_IN_FRAME} in frame
                </span>
            </div>
            <div className={styles.stepperList}>
                <QuantityStepper
                    label="Adults"
                    description={`Ages 13+ · ${pack.includedPax} included, then ${formatPeso(pack.extraAdultPrice)} each`}
                    value={guests.adults}
                    onChange={(value) => setCount("adults", value)}
                    classNames={stepperClassNames}
                />
                <QuantityStepper
                    label="Children"
                    description={`Ages 6–12 · ${formatPeso(pack.extraChildPrice)} each`}
                    value={guests.children}
                    onChange={(value) => setCount("children", value)}
                    classNames={stepperClassNames}
                />
                <QuantityStepper
                    label="Toddlers"
                    description="Ages 0–5 · Free"
                    value={guests.toddlers}
                    onChange={(value) => setCount("toddlers", value)}
                    classNames={stepperClassNames}
                />
                <QuantityStepper
                    label="Pets"
                    description={`First ${pack.freePets} free, then ${formatPeso(pack.extraPetPrice)} each`}
                    value={guests.pets}
                    onChange={(value) => setCount("pets", value)}
                    classNames={stepperClassNames}
                />
            </div>
            {renderPetNote(guests.pets)}
        </section>
    );
}

function renderPetNote(pets: number) {
    if (pets <= 0) {
        return null;
    }

    return (
        <p className={styles.petNote}>
            Pets must be potty-trained or in diapers during the session.
        </p>
    );
}
