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
};

function findPack(data: PortalInitialData, packageId: string): PortalPackage {
    const selected = data.packages.find((item) => item.id === packageId);
    if (selected) {
        return selected;
    }

    return data.packages[0];
}

export default function DoneStep({ data, draft }: DoneStepProps) {
    const pack = findPack(data, draft.packageId);
    const sessionMinutes = getSessionMinutes(pack, draft.extended);
    const sessionPrice = getSessionPrice(pack, draft.extended);
    const total = getBookingTotal(pack, draft, data.addons);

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
