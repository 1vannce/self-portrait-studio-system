"use client";

import { ArrowLeft } from "lucide-react";

import Progress from "@/components/ui/Progress";

import type { SessionPart } from "../../portal.types";
import { cx } from "../../portal.utils";
import styles from "../../portal.module.css";
import PortalBrand from "../shared/PortalBrand";

type SessionHeaderProps = {
    part: SessionPart;
    onBack: () => void;
};

function getTitle(part: SessionPart): string {
    if (part === "schedule") {
        return "Pick a date and time";
    }

    return "Choose your session";
}

export default function SessionHeader({ part, onBack }: SessionHeaderProps) {
    return (
        <div className={styles.sessionHeaderShell}>
            <div
                className={cx(
                    styles.sessionCompactHeader,
                    part === "schedule" && styles.withBack,
                )}
            >
                {renderBackButton(part, onBack)}
                <PortalBrand compact className={styles.sessionLogo} />
                <div className={styles.sessionHeaderCopy}>
                    <p>Step 2 of 4</p>
                    <h1>{getTitle(part)}</h1>
                </div>
            </div>
            <Progress
                step={2}
                className={styles.progress}
                itemClassName={styles.progressItem}
                activeClassName={styles.progressActive}
            />
        </div>
    );
}

function renderBackButton(part: SessionPart, onBack: () => void) {
    if (part !== "schedule") {
        return null;
    }

    return (
        <button
            type="button"
            className={styles.sessionBack}
            onClick={onBack}
            aria-label="Back to package selection"
        >
            <ArrowLeft size={20} />
        </button>
    );
}
