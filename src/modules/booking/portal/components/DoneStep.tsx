"use client";

import { ArrowRight } from "lucide-react";

import Progress from "@/components/ui/Progress";

import {
    formatPeso,
    getBookingTotal,
    getSessionMinutes,
    getSessionPrice,
} from "../portal.pricing";
import type {
    PortalConfirmation,
    PortalDraft,
    PortalInitialData,
    PortalPackage,
} from "../portal.types";
import styles from "../portal.module.css";
import SummaryCard from "./confirm/SummaryCard";
import PortalBrand from "./shared/PortalBrand";
import SuccessCelebration from "./shared/SuccessCelebration";

type DoneStepProps = {
    data: PortalInitialData;
    draft: PortalDraft;
    confirmation: PortalConfirmation | null;
};

function findPack(data: PortalInitialData, packageId: string): PortalPackage {
    const selected = data.packages.find((item) => item.id === packageId);
    if (selected) {
        return selected;
    }

    return data.packages[0];
}

export default function DoneStep({ data, draft, confirmation }: DoneStepProps) {
    const pack = findPack(data, draft.packageId);
    const sessionMinutes = getSessionMinutes(pack, draft.extended);
    const sessionPrice = getSessionPrice(pack, draft.extended);
    // Show the server's total; the local estimate is only a fallback.
    let total = getBookingTotal(pack, draft, data.addons);
    let codes: string[] = [];
    if (confirmation) {
        total = confirmation.total;
        codes = confirmation.codes;
    }

    return (
        <main
            className={`${styles.screen} ${styles.doneScreen}`}
            aria-live="polite"
        >
            <Progress
                step={4}
                className={styles.progress}
                itemClassName={styles.progressItem}
                activeClassName={styles.progressActive}
            />
            <PortalBrand compact />
            <SuccessCelebration celebrate />
            <p className={styles.eyebrow}>Booking confirmed</p>
            <h1>You’re all booked!</h1>
            <p className={styles.lead}>
                Your booking has been successfully confirmed. Keep these
                details handy for your visit.
            </p>
            <SummaryCard
                pack={pack}
                schedule={data.schedule}
                day={draft.day}
                time={draft.time}
                sessionMinutes={sessionMinutes}
                sessionPrice={sessionPrice}
            />
            {renderCodes(codes)}
            <div className={styles.doneTotal}>
                <span>Total due at the studio</span>
                <strong>{formatPeso(total)}</strong>
            </div>
            <div className={styles.doneNote}>
                <strong>Need to make a change?</strong>
                <p>
                    Open this conversation in Messenger and let our studio
                    team know.
                </p>
            </div>
            <a
                className={`${styles.primaryButton} ${styles.messengerButton}`}
                href={data.messengerUrl}
                target="_blank"
                rel="noreferrer"
            >
                Back to Messenger
                <ArrowRight size={18} />
            </a>
            <p className={styles.closingText}>
                We can’t wait to see what you create.
            </p>
        </main>
    );
}

function renderCodes(codes: string[]) {
    if (codes.length === 0) {
        return null;
    }

    let label = "Booking code";
    if (codes.length > 1) {
        label = "Booking codes";
    }

    return (
        <div className={styles.doneTotal}>
            <span>{label}</span>
            <strong>{codes.join(" · ")}</strong>
        </div>
    );
}
