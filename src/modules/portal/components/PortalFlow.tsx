"use client";

import { useRouter } from "next/navigation";
import { useReducer, type Dispatch } from "react";

import { toCents } from "@/modules/booking/booking.rules";

import {
    createInitialFlowState,
    portalFlowReducer,
    type PortalFlowAction,
    type PortalFlowState,
} from "../portal.flow";
import { submitPortalBookingAction } from "../portal.actions";
import { toBookingInput } from "../portal.submit";
import type {
    PortalInitialData,
    PortalPackage,
} from "../portal.types";
import styles from "../portal.module.css";
import ConfirmStep from "./ConfirmStep";
import DoneStep from "./DoneStep";
import LinkCheckStep from "./LinkCheckStep";
import SessionStep from "./SessionStep";

/**
 * Client boundary for the portal. It owns only flow state; data loading and
 * booking writes stay in server components or server actions.
 */
type PortalFlowProps = {
    initialData: PortalInitialData;
    /** The customer's personal booking-link token, sent back with the booking. */
    token: string;
};

/** Returns an error message to show, or null once the booking is created. */
export type SubmitBooking = () => Promise<string | null>;

export default function PortalFlow({ initialData, token }: PortalFlowProps) {
    const router = useRouter();
    const [state, dispatch] = useReducer(
        portalFlowReducer,
        initialData,
        createInitialFlowState,
    );

    function selectPackage(option: PortalPackage) {
        dispatch({
            type: "selectPackage",
            packageId: option.id,
            includedPax: option.includedPax,
        });
    }

    async function submitBooking(): Promise<string | null> {
        const input = toBookingInput(token, state.draft, initialData.schedule);
        if (!input) {
            return "Pick a date and start time first.";
        }

        const result = await submitPortalBookingAction(input);
        if (!result.success) {
            if (result.code === "CONFLICT") {
                // Someone else took the time: reload availability from the
                // server and clear the stale choice so a free time can be picked.
                dispatch({ type: "setTime", time: "" });
                router.refresh();
            }
            return result.error;
        }

        dispatch({
            type: "confirmBooking",
            confirmation: {
                codes: result.data.codes,
                total: toCents(result.data.total),
            },
        });
        return null;
    }

    const screen = renderStep({
        data: initialData,
        state,
        selectPackage,
        submitBooking,
        dispatch,
    });

    return (
        <div className={styles.shell}>
            <div key={state.step} className={styles.screenTransition}>
                {screen}
            </div>
        </div>
    );
}

type RenderStepInput = {
    data: PortalInitialData;
    state: PortalFlowState;
    selectPackage: (option: PortalPackage) => void;
    submitBooking: SubmitBooking;
    dispatch: Dispatch<PortalFlowAction>;
};

function renderStep({
    data,
    state,
    selectPackage,
    submitBooking,
    dispatch,
}: RenderStepInput) {
    if (state.step === 1) {
        return (
            <LinkCheckStep
                data={data}
                onContinue={() => dispatch({ type: "startSession" })}
            />
        );
    }

    if (state.step === 2) {
        return (
            <SessionStep
                data={data}
                part={state.sessionPart}
                draft={state.draft}
                onSetPart={(part) => dispatch({ type: "setSessionPart", part })}
                onSelectPackage={selectPackage}
                onSelectDay={(day) => dispatch({ type: "setDay", day })}
                onSelectTime={(time) => dispatch({ type: "setTime", time })}
                onSetExtended={(extended) =>
                    dispatch({ type: "setExtended", extended })
                }
                onClearSchedule={() => dispatch({ type: "clearSchedule" })}
                onGoToConfirm={() => dispatch({ type: "goToConfirm" })}
            />
        );
    }

    if (state.step === 3) {
        return (
            <ConfirmStep
                data={data}
                draft={state.draft}
                onBack={() => dispatch({ type: "backToSchedule" })}
                onUpdateDraft={(patch) =>
                    dispatch({ type: "updateDraft", patch })
                }
                onConfirm={submitBooking}
            />
        );
    }

    return (
        <DoneStep
            data={data}
            draft={state.draft}
            confirmation={state.confirmation}
        />
    );
}
