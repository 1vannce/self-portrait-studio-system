"use client";

import { Check } from "lucide-react";
import { useState } from "react";

import Progress from "@/components/ui/Progress";

import type { PortalInitialData } from "../portal.types";
import { cx } from "../portal.utils";
import styles from "../portal.module.css";
import LocationCard from "./shared/LocationCard";
import LocationMap from "./shared/LocationMap";
import PortalActionBar from "./shared/PortalActionBar";
import PortalBrand from "./shared/PortalBrand";

type LinkCheckStepProps = {
    data: PortalInitialData;
    onContinue: () => void;
};

export default function LinkCheckStep({
    data,
    onContinue,
}: LinkCheckStepProps) {
    const [confirmed, setConfirmed] = useState(false);
    const [locationSelected, setLocationSelected] = useState(true);

    const customerName = data.customer.fullName.trim();
    let heading = "Let’s book your session";
    let lead = (
        <>
            You’re booking with <strong>{data.studio.shortName}</strong> at
            Cebu City. Add your name when you confirm.
        </>
    );
    let confirmLabel = "Yes, this is the right studio.";
    if (customerName.length > 0) {
        heading = "Is this you?";
        lead = (
            <>
                You’re booking as <strong>{customerName}</strong> at{" "}
                {data.studio.shortName}, Cebu City.
            </>
        );
        confirmLabel = "Yes, that’s me, and this is the right studio.";
    }

    return (
        <>
            <main className={cx(styles.screen, styles.linkScreen)}>
                <Progress
                    step={1}
                    className={styles.progress}
                    itemClassName={styles.progressItem}
                    activeClassName={styles.progressActive}
                />
                <PortalBrand />

                <div className={styles.introBlock}>
                    <p className={styles.eyebrow}>
                        Your booking link from Messenger
                    </p>
                    <h1>{heading}</h1>
                    <p className={styles.lead}>{lead}</p>
                </div>

                <div
                    className={cx(
                        styles.locationMapCard,
                        locationSelected && styles.selected,
                    )}
                >
                    <div className={styles.locationMapHeading}>
                        <div>
                            <p className={styles.eyebrow}>Your studio</p>
                            <h2>Find us in Cebu City</h2>
                        </div>
                        <span className={styles.mapProvider}>
                            {data.studio.mapProvider}
                        </span>
                    </div>
                    <div
                        className={styles.mapCanvas}
                        aria-label="Interactive map showing OH MEDIA Self-Portrait Studio in Cebu City"
                    >
                        <LocationMap
                            position={data.studio.position}
                            token={data.studio.mapboxToken}
                            onMarkerClick={() => setLocationSelected(true)}
                        />
                    </div>
                    <LocationCard
                        studio={data.studio}
                        selected={locationSelected}
                        onSelect={() => setLocationSelected(true)}
                    />
                </div>

                <div className={styles.securityNote}>
                    <strong>This is your personal booking link.</strong>
                    <p>
                        For your privacy, it only works for you and expires in{" "}
                        {data.bookingLinkExpiresInHours} hours.
                    </p>
                </div>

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
            </main>

            <PortalActionBar
                actionLabel="Continue"
                disabled={!confirmed}
                onClick={onContinue}
            />
        </>
    );
}

function renderCheck(confirmed: boolean) {
    if (!confirmed) {
        return null;
    }

    return <Check size={16} />;
}
