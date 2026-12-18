"use client";

import { useReducer, type Dispatch } from "react";

import {
    createInitialFlowState,
    portalFlowReducer,
    type PortalFlowAction,
    type PortalFlowState,
} from "../portal.flow";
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
};

export default function PortalFlow({ initialData }: PortalFlowProps) {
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

    const screen = renderStep({
        data: initialData,
        state,
        selectPackage,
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
    dispatch: Dispatch<PortalFlowAction>;
};

function renderStep({ data, state, selectPackage, dispatch }: RenderStepInput) {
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
                onConfirm={() => dispatch({ type: "confirmBooking" })}
            />
        );
    }

    return <DoneStep data={data} draft={state.draft} />;
}
