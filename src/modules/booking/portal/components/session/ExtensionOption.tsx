"use client";

import { Check } from "lucide-react";

import { formatPeso } from "../../portal.pricing";
import { formatSlot } from "../../portal.schedule";
import type { PortalPackage } from "../../portal.types";
import { cx } from "../../portal.utils";
import styles from "../../portal.module.css";

type ExtensionOptionProps = {
    pack: PortalPackage;
    extensionStart: number;
    extended: boolean;
    onExtendedChange: (extended: boolean) => void;
};

export default function ExtensionOption({
    pack,
    extensionStart,
    extended,
    onExtendedChange,
}: ExtensionOptionProps) {
    return (
        <label
            className={cx(styles.extensionCard, extended && styles.selected)}
        >
            <input
                type="checkbox"
                checked={extended}
                onChange={(event) => onExtendedChange(event.target.checked)}
            />
            <span className={styles.customCheck}>
                {renderCheck(extended)}
            </span>
            <span>
                <strong>Extend with the next slot</strong>
                <small>
                    Book {formatSlot(extensionStart)} too for a{" "}
                    {pack.minutes * 2}-minute session. Adds{" "}
                    {formatPeso(pack.price)}.
                </small>
            </span>
        </label>
    );
}

function renderCheck(extended: boolean) {
    if (!extended) {
        return null;
    }

    return <Check size={16} />;
}
