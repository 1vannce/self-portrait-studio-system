"use client";

import { formatPeso, getSessionPrice } from "../portal.pricing";
import type {
    PortalDraft,
    PortalInitialData,
    PortalPackage,
    SessionPart,
} from "../portal.types";
import { cx } from "../portal.utils";
import styles from "../portal.module.css";
import PackageStep from "./session/PackageStep";
import ScheduleStep from "./session/ScheduleStep";
import SessionHeader from "./session/SessionHeader";
import PortalActionBar from "./shared/PortalActionBar";

/**
 * Coordinates the package and schedule sub-steps plus their shared footer.
 * Quote-only packages leave the flow here and hand off to Messenger; only
 * fixed-price packages continue to scheduling and confirmation.
 */
type SessionStepProps = {
    data: PortalInitialData;
    part: SessionPart;
    draft: PortalDraft;
    onSetPart: (part: SessionPart) => void;
    onSelectPackage: (option: PortalPackage) => void;
    onSelectDay: (day: number) => void;
    onSelectTime: (time: string) => void;
    onSetExtended: (extended: boolean) => void;
    onClearSchedule: () => void;
    onGoToConfirm: () => void;
};

export default function SessionStep({
    data,
    part,
    draft,
    onSetPart,
    onSelectPackage,
    onSelectDay,
    onSelectTime,
    onSetExtended,
    onClearSchedule,
    onGoToConfirm,
}: SessionStepProps) {
    const selectedPack = findSelectedPackage(data, draft.packageId);

    return (
        <>
            <main
                className={cx(
                    styles.screen,
                    styles.bookingScreen,
                    styles.sessionRedesign,
                )}
            >
                <SessionHeader
                    part={part}
                    onBack={() => onSetPart("packages")}
                />
                <div key={part} className={styles.sessionPart}>
                    {renderPart({
                        data,
                        part,
                        draft,
                        pack: selectedPack,
                        onSelectPackage,
                        onSelectDay,
                        onSelectTime,
                        onSetExtended,
                        onClearSchedule,
                    })}
                </div>
            </main>

            {renderFooter({
                data,
                part,
                draft,
                pack: selectedPack,
                onSetPart,
                onGoToConfirm,
            })}
        </>
    );
}

function findSelectedPackage(
    data: PortalInitialData,
    packageId: string,
): PortalPackage {
    const selected = data.packages.find((item) => item.id === packageId);
    if (selected) {
        return selected;
    }

    return data.packages[0];
}

type PartInput = {
    data: PortalInitialData;
    part: SessionPart;
    draft: PortalDraft;
    pack: PortalPackage;
    onSelectPackage: (option: PortalPackage) => void;
    onSelectDay: (day: number) => void;
    onSelectTime: (time: string) => void;
    onSetExtended: (extended: boolean) => void;
    onClearSchedule: () => void;
};

function renderPart(input: PartInput) {
    if (input.part === "packages") {
        return (
            <PackageStep
                packages={input.data.packages}
                selectedPackageId={input.draft.packageId}
                onSelectPackage={input.onSelectPackage}
            />
        );
    }

    return (
        <ScheduleStep
            data={input.data}
            pack={input.pack}
            draft={input.draft}
            onSelectDay={input.onSelectDay}
            onSelectTime={input.onSelectTime}
            onSetExtended={input.onSetExtended}
            onClearSchedule={input.onClearSchedule}
        />
    );
}

type FooterInput = {
    data: PortalInitialData;
    part: SessionPart;
    draft: PortalDraft;
    pack: PortalPackage;
    onSetPart: (part: SessionPart) => void;
    onGoToConfirm: () => void;
};

function renderFooter(input: FooterInput) {
    if (input.part === "packages") {
        if (input.pack.isQuoteOnly) {
            return (
                <PortalActionBar
                    label="Custom package"
                    value="By quote"
                    actionLabel="Message the studio"
                    href={input.data.messengerUrl}
                />
            );
        }

        return (
            <PortalActionBar
                label="From"
                value={input.pack.priceLabel}
                actionLabel="Continue"
                onClick={() => input.onSetPart("schedule")}
            />
        );
    }

    const sessionPrice = getSessionPrice(input.pack, input.draft.extended);
    const disabled = input.draft.day === null || !input.draft.time;

    return (
        <PortalActionBar
            label="Estimated total"
            value={formatPeso(sessionPrice)}
            actionLabel="Continue"
            disabled={disabled}
            onClick={input.onGoToConfirm}
        />
    );
}
