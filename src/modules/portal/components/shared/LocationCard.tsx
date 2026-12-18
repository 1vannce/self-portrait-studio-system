"use client";

import { Check, MapPin } from "lucide-react";

import type { PortalStudio } from "../../portal.types";
import { cx } from "../../portal.utils";
import styles from "../../portal.module.css";

type LocationCardProps = {
    studio: PortalStudio;
    selected: boolean;
    onSelect: () => void;
};

export default function LocationCard({
    studio,
    selected,
    onSelect,
}: LocationCardProps) {
    return (
        <button
            className={cx(styles.locationSelection, selected && styles.selected)}
            type="button"
            aria-pressed={selected}
            onClick={onSelect}
        >
            <span className={styles.iconTile}>
                <MapPin size={20} />
            </span>
            <span className={styles.locationCopy}>
                <strong>{studio.name}</strong>
                <small>
                    {studio.addressLines[0]}
                    <br />
                    {studio.addressLines[1]}
                </small>
            </span>
            {renderStatus(selected)}
        </button>
    );
}

function renderStatus(selected: boolean) {
    if (!selected) {
        return null;
    }

    return (
        <span className={styles.locationStatus}>
            <Check size={14} />
            Selected
        </span>
    );
}
