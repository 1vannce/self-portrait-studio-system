"use client";

import { Check } from "lucide-react";

import QuantityStepper from "@/components/ui/QuantityStepper";

import { formatPeso, getSelectedAddons } from "../../portal.pricing";
import type { PortalAddon } from "../../portal.types";
import { cx } from "../../portal.utils";
import styles from "../../portal.module.css";
import { stepperClassNames } from "./stepper-class-names";

/** The advance photo edit is the add-on charged per photo. */
const ADVANCE_EDIT_UNIT = "photo";

/** The most CreateBookingDTO accepts for one add-on. */
const MAX_ADDON_QUANTITY = 20;

type AddonPickerProps = {
    addons: PortalAddon[];
    /** Chosen add-ons: add-on id to quantity. */
    quantities: Record<string, number>;
    onToggle: (addonId: string) => void;
    onQuantityChange: (addonId: string, quantity: number) => void;
};

export default function AddonPicker({
    addons,
    quantities,
    onToggle,
    onQuantityChange,
}: AddonPickerProps) {
    const selected = getSelectedAddons(addons, quantities);
    const hasAdvanceEdit = selected.some(
        (item) => item.addon.unit === ADVANCE_EDIT_UNIT,
    );
    const countable = selected.filter((item) => item.addon.allowsQuantity);

    return (
        <section className={styles.formSection}>
            <h2>Add-ons</h2>
            <div className={styles.addonGrid}>
                {addons.map((addon) => {
                    const isSelected = addon.id in quantities;
                    return (
                        <button
                            key={addon.id}
                            type="button"
                            className={cx(isSelected && styles.selected)}
                            onClick={() => onToggle(addon.id)}
                        >
                            <span className={styles.addonCheck}>
                                {renderCheck(isSelected)}
                            </span>
                            <strong>{addon.name}</strong>
                            <small>{addon.sub}</small>
                        </button>
                    );
                })}
            </div>
            <div className={styles.stepperList}>
                {countable.map(({ addon, quantity }) => (
                    <QuantityStepper
                        key={addon.id}
                        label={addon.name}
                        description={`${formatPeso(addon.price)} per ${addon.unit}`}
                        value={quantity}
                        min={1}
                        max={MAX_ADDON_QUANTITY}
                        onChange={(value) => onQuantityChange(addon.id, value)}
                        classNames={stepperClassNames}
                    />
                ))}
            </div>
            {renderEditNote(hasAdvanceEdit)}
        </section>
    );
}

function renderCheck(selected: boolean) {
    if (!selected) {
        return null;
    }

    return <Check size={14} />;
}

function renderEditNote(selected: boolean) {
    if (!selected) {
        return null;
    }

    return (
        <p className={styles.fieldHelp}>
            Advance edits are emailed within 3 working days.
        </p>
    );
}
