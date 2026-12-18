"use client";

import { Check } from "lucide-react";

import type { PortalAddon } from "../../portal.types";
import { cx } from "../../portal.utils";
import styles from "../../portal.module.css";

type AddonPickerProps = {
    addons: PortalAddon[];
    selectedIds: string[];
    onToggle: (addonId: string) => void;
};

export default function AddonPicker({
    addons,
    selectedIds,
    onToggle,
}: AddonPickerProps) {
    return (
        <section className={styles.formSection}>
            <p className={styles.eyebrow}>Make it yours</p>
            <h2>Add-ons</h2>
            <div className={styles.addonGrid}>
                {addons.map((addon) => {
                    const isSelected = selectedIds.includes(addon.id);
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
            {renderEditNote(selectedIds.includes("edit"))}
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
