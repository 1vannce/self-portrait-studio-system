"use client";

import { Check } from "lucide-react";

import type { PortalBackdrop } from "../../portal.types";
import { cx } from "../../portal.utils";
import styles from "../../portal.module.css";

type BackdropPickerProps = {
    options: PortalBackdrop[];
    selected: string[];
    allowsMultiple: boolean;
    onToggle: (name: string) => void;
};

function getHelp(allowsMultiple: boolean): string {
    if (allowsMultiple) {
        return "Choose as many backdrop colors as you like.";
    }

    return "Choose one backdrop color.";
}

export default function BackdropPicker({
    options,
    selected,
    allowsMultiple,
    onToggle,
}: BackdropPickerProps) {
    return (
        <section className={styles.formSection}>
            <h2>Backdrop</h2>
            <p className={styles.sectionHelp}>{getHelp(allowsMultiple)}</p>
            <div className={styles.swatches}>
                {options.map((option) => {
                    const isSelected = selected.includes(option.name);
                    return (
                        <button
                            key={option.name}
                            type="button"
                            className={cx(isSelected && styles.selected)}
                            aria-pressed={isSelected}
                            onClick={() => onToggle(option.name)}
                        >
                            <span style={{ background: option.color }}>
                                {renderCheck(isSelected, option.name)}
                            </span>
                            <small>{option.name}</small>
                        </button>
                    );
                })}
            </div>
        </section>
    );
}

function renderCheck(selected: boolean, name: string) {
    if (!selected) {
        return null;
    }

    let color = "white";
    if (name === "White" || name === "Gray") {
        color = "black";
    }
    return <Check size={28} color={color} aria-hidden="true" />;
}
