"use client";

import { ArrowLeft } from "lucide-react";

import Progress from "@/components/ui/Progress";

import type { SessionPart } from "../../portal.types";
import styles from "../../portal.module.css";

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
                className={styles.sessionCompactHeader}
            >
                {renderBackButton(part, onBack)}
                <div className={styles.sessionHeaderCopy}>
                    <h1>{getTitle(part)}</h1>
                </div>
                <span className={styles.stepCount}>Step 2 of 4</span>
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
