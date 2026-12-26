"use client";

import { ArrowLeft } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import Progress from "@/components/ui/Progress";

import {
    formatPeso,
    getBookingTotal,
    getSessionMinutes,
    getSessionPrice,
    isValidEmail,
} from "../portal.pricing";
import type {
    PortalDraft,
    PortalDraftDetails,
    PortalGuestCounts,
    PortalInitialData,
    PortalPackage,
} from "../portal.types";
import styles from "../portal.module.css";
import AddonPicker from "./confirm/AddonPicker";
import BackdropPicker from "./confirm/BackdropPicker";
import ConfirmationDialog from "./confirm/ConfirmationDialog";
import ContactFields from "./confirm/ContactFields";
import GuestsSection from "./confirm/GuestsSection";
import OccasionField from "./confirm/OccasionField";
import PriceBreakdown from "./confirm/PriceBreakdown";
import SummaryCard, { findBackdrop } from "./confirm/SummaryCard";
import PortalActionBar from "./shared/PortalActionBar";

/**
 * Fixed-price confirmation form. Confirming sends the draft to the booking
 * server action; the totals shown here are estimates the server recomputes.
 */
type ConfirmStepProps = {
    data: PortalInitialData;
    draft: PortalDraft;
    onBack: () => void;
    onUpdateDraft: (patch: Partial<PortalDraftDetails>) => void;
    /** Resolves to an error message, or null once the booking is created. */
    onConfirm: () => Promise<string | null>;
};

function findPack(data: PortalInitialData, packageId: string): PortalPackage {
    const selected = data.packages.find((item) => item.id === packageId);
    if (selected) {
        return selected;
    }

    return data.packages[0];
}

export default function ConfirmStep({
    data,
    draft,
    onBack,
    onUpdateDraft,
    onConfirm,
}: ConfirmStepProps) {
    const [emailTouched, setEmailTouched] = useState(false);
    const [showConfirmation, setShowConfirmation] = useState(false);
    const [closingConfirmation, setClosingConfirmation] = useState(false);
    const [processing, setProcessing] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);
    const closeTimer = useRef<number | null>(null);

    const pack = findPack(data, draft.packageId);
    const emailValid = isValidEmail(draft.email);
    const sessionPrice = getSessionPrice(pack, draft.extended);
    const sessionMinutes = getSessionMinutes(pack, draft.extended);
    const total = getBookingTotal(pack, draft, data.addons);
    // A time someone else took is cleared while this step stays open.
    const hasSchedule = draft.day !== null && draft.time !== "";
    const submitDisabled =
        !hasSchedule ||
        !draft.name.trim() ||
        !emailValid ||
        draft.backdrops.length === 0;

    useEffect(() => {
        return () => {
            if (closeTimer.current !== null) {
                window.clearTimeout(closeTimer.current);
            }
        };
    }, []);

    function closeConfirmation() {
        if (processing || closingConfirmation) {
            return;
        }

        setClosingConfirmation(true);
        closeTimer.current = window.setTimeout(() => {
            setShowConfirmation(false);
            setClosingConfirmation(false);
            setSubmitError(null);
            closeTimer.current = null;
        }, 180);
    }

    async function finalizeBooking() {
        if (processing) {
            return;
        }

        setProcessing(true);
        setSubmitError(null);
        let error: string | null;
        try {
            error = await onConfirm();
        } catch {
            // The booking may have been saved before the connection dropped,
            // and a saved booking uses up the link, so don't invite a retry.
            error =
                "We couldn’t confirm your booking. It may have gone through, so please message us on Messenger before trying again.";
        }
        // On success the flow moves to the done step and this form unmounts.
        if (error !== null) {
            setSubmitError(error);
            setProcessing(false);
        }
    }

    function setGuests(guests: PortalGuestCounts) {
        onUpdateDraft({ guests });
    }

    function toggleBackdrop(name: string) {
        if (draft.backdrops.includes(name)) {
            onUpdateDraft({
                backdrops: draft.backdrops.filter((item) => item !== name),
            });
            return;
        }

        if (!pack.allowsMultipleBackdrops) {
            onUpdateDraft({ backdrops: [name] });
            return;
        }

        onUpdateDraft({ backdrops: [...draft.backdrops, name] });
    }

    function toggleAddon(addonId: string) {
        if (addonId in draft.addonQuantities) {
            const addonQuantities = { ...draft.addonQuantities };
            delete addonQuantities[addonId];
            onUpdateDraft({ addonQuantities });
            return;
        }

        setAddonQuantity(addonId, 1);
    }

    function setAddonQuantity(addonId: string, quantity: number) {
        onUpdateDraft({
            addonQuantities: { ...draft.addonQuantities, [addonId]: quantity },
        });
    }

    let hint = `Total ${formatPeso(total)}`;
    if (!hasSchedule) {
        hint = "Go back and pick a time to continue";
    } else if (!emailValid) {
        hint = "Add your email to continue";
    } else if (draft.backdrops.length === 0) {
        hint = "Choose a backdrop to continue";
    }

    return (
        <>
            <main className={styles.screen}>
                <div className={styles.confirmHeader}>
                    <button type="button" onClick={onBack} aria-label="Back">
                        <ArrowLeft size={20} />
                    </button>
                    <h1>Confirm booking</h1>
                    <span>Step 3 of 4</span>
                </div>
                <Progress
                    step={3}
                    className={styles.progress}
                    itemClassName={styles.progressItem}
                    activeClassName={styles.progressActive}
                />

                <SummaryCard
                    pack={pack}
                    schedule={data.schedule}
                    day={draft.day}
                    time={draft.time}
                    sessionMinutes={sessionMinutes}
                    sessionPrice={sessionPrice}
                    backdrop={findBackdrop(data.backdrops, draft.backdrops)}
                    onEdit={onBack}
                />

                <ContactFields
                    name={draft.name}
                    namePrefilled={data.customer.fullName.trim().length > 0}
                    email={draft.email}
                    emailTouched={emailTouched}
                    onNameChange={(name) => onUpdateDraft({ name })}
                    onEmailChange={(email) => onUpdateDraft({ email })}
                    onEmailBlur={() => setEmailTouched(true)}
                />

                <GuestsSection
                    pack={pack}
                    guests={draft.guests}
                    onChange={setGuests}
                />

                <BackdropPicker
                    options={data.backdrops}
                    selected={draft.backdrops}
                    allowsMultiple={pack.allowsMultipleBackdrops}
                    onToggle={toggleBackdrop}
                />

                <AddonPicker
                    addons={data.addons}
                    quantities={draft.addonQuantities}
                    onToggle={toggleAddon}
                    onQuantityChange={setAddonQuantity}
                />

                <OccasionField
                    value={draft.occasion}
                    onChange={(occasion) => onUpdateDraft({ occasion })}
                />

                <PriceBreakdown
                    pack={pack}
                    draft={draft}
                    addons={data.addons}
                />

                <div className={styles.finePrint}>
                    <p>
                        <strong>Please arrive on time.</strong> We allow a
                        10-minute grace period for late arrivals.
                    </p>
                    <p>
                        Cancel or move your booking at least 3 working days
                        ahead.
                    </p>
                </div>
            </main>

            <PortalActionBar
                actionLabel="Confirm booking"
                disabled={submitDisabled}
                loading={processing}
                onClick={() => setShowConfirmation(true)}
                hint={hint}
            />

            <ConfirmationDialog
                open={showConfirmation}
                closing={closingConfirmation}
                processing={processing}
                hasSchedule={hasSchedule}
                pack={pack}
                schedule={data.schedule}
                email={draft.email}
                day={draft.day}
                time={draft.time}
                sessionMinutes={sessionMinutes}
                total={total}
                error={submitError}
                onClose={closeConfirmation}
                onConfirm={finalizeBooking}
            />
        </>
    );
}
