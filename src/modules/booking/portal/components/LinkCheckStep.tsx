"use client";

import { Check } from "lucide-react";
import Image from "next/image";
import { useState } from "react";

import headingImage from "@/components/media/OH_MEDIA_HEADING_IMAGE.jpg";
import Progress from "@/components/ui/Progress";

import type { PortalInitialData, PortalStudio } from "../portal.types";
import { cx } from "../portal.utils";
import styles from "../portal.module.css";
import LocationMap from "./shared/LocationMap";
import PortalActionBar from "./shared/PortalActionBar";

type LinkCheckStepProps = {
    data: PortalInitialData;
    onContinue: () => void;
};

export default function LinkCheckStep({
    data,
    onContinue,
}: LinkCheckStepProps) {
    const [confirmed, setConfirmed] = useState(false);

    const customerName = data.customer.fullName.trim();
    let heading = "Let’s book your session";
    let lead = "It takes about two minutes. Booking is free, and you pay at the studio after your session.";
    let confirmLabel = "Yes, this is the right studio.";
    if (customerName.length > 0) {
        heading = `Hi, ${customerName}`;
        confirmLabel = "Yes, that’s me, and this is the right studio.";
        lead = "Let’s book your session. Booking is free, and you pay at the studio after your session.";
    }

    return (
        <>
            <main className={cx(styles.screen, styles.linkScreen)}>
                <Image
                    src={headingImage}
                    alt="OH MEDIA Self-Portrait Studio. Select your package, customize your setup, snap it!"
                    className={styles.heroImage}
                    sizes="(max-width: 640px) 100vw, 640px"
                    preload
                />
                <Progress
                    step={1}
                    className={styles.progress}
                    itemClassName={styles.progressItem}
                    activeClassName={styles.progressActive}
                />

                <h1>{heading}</h1>
                <p className={styles.lead}>{lead}</p>

                <section className={styles.location}>
                    <h2>Where to go</h2>
                    <address>
                        <strong>{data.studio.name}</strong>
                        <br />
                        {data.studio.addressLines[0]}
                        <br />
                        {data.studio.addressLines[1]}
                    </address>
                    {renderMap(data.studio)}
                </section>

                <label
                    className={cx(
                        styles.confirmCard,
                        confirmed && styles.selected,
                    )}
                >
                    <input
                        type="checkbox"
                        checked={confirmed}
                        onChange={(event) => setConfirmed(event.target.checked)}
                    />
                    <span className={styles.customCheck}>
                        {renderCheck(confirmed)}
                    </span>
                    <span>{confirmLabel}</span>
                </label>
                <p className={styles.fieldHelp}>
                    This link is only for you. It works for one booking and
                    expires after {data.bookingLinkExpiresInHours} hours.
                </p>
            </main>

            <PortalActionBar
                actionLabel="Choose a session"
                disabled={!confirmed}
                onClick={onContinue}
            />
        </>
    );
}

/** The map needs a Mapbox token. Without one, the address is enough. */
function renderMap(studio: PortalStudio) {
    if (!studio.mapboxToken) {
        return null;
    }

    return (
        <div
            className={styles.mapCanvas}
            aria-label="Map showing OH MEDIA Self-Portrait Studio in Cebu City"
        >
            <LocationMap position={studio.position} token={studio.mapboxToken} />
        </div>
    );
}

function renderCheck(confirmed: boolean) {
    if (!confirmed) {
        return null;
    }

    return <Check size={16} />;
}
