import { ArrowRight } from "lucide-react";

import styles from "../portal.module.css";
import PortalBrand from "./shared/PortalBrand";

/**
 * A full-screen message for when the portal cannot start: a link that is not
 * valid (for any reason, never which one), too many attempts, or no package
 * that can be booked. It sends the customer back to Messenger.
 */
export type PortalNoticeKind = "invalid" | "rate_limited" | "unavailable";

const NOTICES: Record<
    PortalNoticeKind,
    { eyebrow: string; title: string; body: string }
> = {
    invalid: {
        eyebrow: "Booking link",
        title: "This link is no longer valid",
        body: "Booking links work once and expire after a day. Message us on Messenger and we’ll send you a new one.",
    },
    rate_limited: {
        eyebrow: "Booking link",
        title: "Please try again in a few minutes",
        body: "We’ve had too many attempts from your connection. Wait a little, then open your link again.",
    },
    unavailable: {
        eyebrow: "Booking",
        title: "Online booking is paused",
        body: "We can’t take bookings online right now. Message us on Messenger and we’ll book you in.",
    },
};

type PortalNoticeProps = {
    kind: PortalNoticeKind;
    messengerUrl: string;
};

export default function PortalNotice({ kind, messengerUrl }: PortalNoticeProps) {
    const notice = NOTICES[kind];

    return (
        <div className={styles.shell}>
            <main className={`${styles.screen} ${styles.doneScreen}`}>
                <PortalBrand compact />
                <p className={styles.eyebrow}>{notice.eyebrow}</p>
                <h1>{notice.title}</h1>
                <p className={styles.lead}>{notice.body}</p>
                <a
                    className={`${styles.primaryButton} ${styles.messengerButton}`}
                    href={messengerUrl}
                    target="_blank"
                    rel="noreferrer"
                >
                    Open Messenger
                    <ArrowRight size={18} />
                </a>
            </main>
        </div>
    );
}
