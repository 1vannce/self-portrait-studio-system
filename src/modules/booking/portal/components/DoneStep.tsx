"use client";

import { useLayoutEffect } from "react";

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
import SummaryCard, { findBackdrop } from "./confirm/SummaryCard";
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

    // The confirm form leaves the page scrolled down, which would open this
    // screen with the celebration already out of view.
    useLayoutEffect(() => {
        window.scrollTo(0, 0);
    }, []);

    return (
        <main
            className={`${styles.screen} ${styles.doneScreen} ${styles.bookedScreen}`}
            aria-live="polite"
        >
            <Progress
                step={4}
                className={styles.progress}
                itemClassName={styles.progressItem}
                activeClassName={styles.progressActive}
            />
            <SuccessCelebration celebrate />
            <h1>You’re booked!</h1>
            <p className={styles.lead}>
                Show your booking code when you arrive. You pay at the studio
                after your session.
            </p>
            <SummaryCard
                pack={pack}
                schedule={data.schedule}
                day={draft.day}
                time={draft.time}
                sessionMinutes={sessionMinutes}
                sessionPrice={sessionPrice}
                backdrop={findBackdrop(data.backdrops, draft.backdrops)}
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
            </a>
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
            <strong>{codes.join(", ")}</strong>
        </div>
    );
}
