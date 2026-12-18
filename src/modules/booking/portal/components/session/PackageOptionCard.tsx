"use client";

import Image, { type StaticImageData } from "next/image";

import portrait from "@/components/media/studio-portrait.png";
import groupPortrait from "@/components/media/studio-group.webp";

import type { PackageImageKey, PortalPackage } from "../../portal.types";
import { cx } from "../../portal.utils";
import styles from "../../portal.module.css";

const packageImages: Record<PackageImageKey, StaticImageData> = {
    solo: portrait,
    squad: groupPortrait,
    custom: groupPortrait,
};

function getCropClass(key: PortalPackage["crop"]): string {
    if (key === "solo") {
        return styles.cropSolo;
    }
    if (key === "squad") {
        return styles.cropSquad;
    }

    return styles.cropCustom;
}

function getPriceText(option: PortalPackage): string {
    if (option.isQuoteOnly) {
        return "Quote";
    }

    return option.priceLabel;
}

type PackageOptionCardProps = {
    option: PortalPackage;
    selected: boolean;
    onSelect: () => void;
};

export default function PackageOptionCard({
    option,
    selected,
    onSelect,
}: PackageOptionCardProps) {
    const image = packageImages[option.imageKey];

    return (
        <button
            type="button"
            role="radio"
            aria-checked={selected}
            className={cx(styles.sessionOption, selected && styles.selected)}
            onClick={onSelect}
        >
            <span
                className={cx(
                    styles.sessionOptionPhoto,
                    getCropClass(option.crop),
                )}
            >
                <Image
                    src={image}
                    alt={option.imageAlt}
                    className={styles.optionImage}
                />
            </span>
            <span className={styles.sessionOptionContent}>
                <span className={styles.sessionOptionTitle}>
                    <strong>{option.optionTitle}</strong>
                    <b>{getPriceText(option)}</b>
                </span>
                <span className={styles.sessionOptionDescription}>
                    {option.optionDescription}
                </span>
                <span className={styles.sessionChips}>
                    {option.chips.map((chip) => (
                        <small key={chip}>{chip}</small>
                    ))}
                </span>
            </span>
        </button>
    );
}
