"use client";

import { useState } from "react";

import {
    canExtendSession,
    getExtensionStart,
} from "../../portal.schedule";
import type {
    PortalDraft,
    PortalInitialData,
    PortalPackage,
    SchedulePeriod,
} from "../../portal.types";
import ExtensionOption from "./ExtensionOption";
import GoodToKnow from "./GoodToKnow";
import TimeSlotGrid from "./TimeSlotGrid";
import WeekStrip from "./WeekStrip";

/**
 * Local state holds only the visible week and morning/afternoon toggle.
 * Selected day, time, and extension live in the shared draft reducer so they
 * survive moving between portal steps.
 */
type ScheduleStepProps = {
    data: PortalInitialData;
    pack: PortalPackage;
    draft: PortalDraft;
    onSelectDay: (day: number) => void;
    onSelectTime: (time: string) => void;
    onSetExtended: (extended: boolean) => void;
    onClearSchedule: () => void;
};

export default function ScheduleStep({
    data,
    pack,
    draft,
    onSelectDay,
    onSelectTime,
    onSetExtended,
    onClearSchedule,
}: ScheduleStepProps) {
    const [weekStart, setWeekStart] = useState(data.schedule.initialWeekStart);
    const [period, setPeriod] = useState<SchedulePeriod>("morning");

    const extensionStart = getExtensionStart(data.schedule, draft.time);
    const canExtend =
        extensionStart !== null &&
        canExtendSession(data.schedule, pack, draft.day, draft.time);

    function moveWeek(amount: number) {
        const next = Math.max(
            data.schedule.minWeekStart,
            Math.min(data.schedule.maxWeekStart, weekStart + amount),
        );
        setWeekStart(next);
        onClearSchedule();
    }

    function changePeriod(nextPeriod: SchedulePeriod) {
        setPeriod(nextPeriod);
        onSelectTime("");
    }

    return (
        <>
            <WeekStrip
                schedule={data.schedule}
                weekStart={weekStart}
                selectedDay={draft.day}
                onSelectDay={onSelectDay}
                onMoveWeek={moveWeek}
            />
            <TimeSlotGrid
                schedule={data.schedule}
                pack={pack}
                day={draft.day}
                time={draft.time}
                period={period}
                onPeriodChange={changePeriod}
                onTimeChange={onSelectTime}
            />
            {renderExtension(
                extensionStart,
                canExtend,
                pack,
                draft.extended,
                onSetExtended,
            )}
            <GoodToKnow />
        </>
    );
}

function renderExtension(
    extensionStart: number | null,
    canExtend: boolean,
    pack: PortalPackage,
    extended: boolean,
    onSetExtended: (extended: boolean) => void,
) {
    if (extensionStart === null || !canExtend) {
        return null;
    }

    return (
        <ExtensionOption
            pack={pack}
            extensionStart={extensionStart}
            extended={extended}
            onExtendedChange={onSetExtended}
        />
    );
}
