import { getDefaultGuests } from "./portal.schedule";
import type {
    PortalConfirmation,
    PortalDraft,
    PortalDraftDetails,
    PortalGuestCounts,
    PortalInitialData,
    PortalStep,
    SessionPart,
} from "./portal.types";

/**
 * Pure state machine for the portal flow. Components dispatch actions while
 * PortalFlow connects this reducer to React. Package changes reset
 * package-dependent choices; contact details survive back navigation.
 */
export type PortalFlowState = {
    step: PortalStep;
    sessionPart: SessionPart;
    draft: PortalDraft;
    /** Set once the server has created the booking. */
    confirmation: PortalConfirmation | null;
};

export type PortalFlowAction =
    | { type: "backToLink" }
    | { type: "startSession" }
    | { type: "setSessionPart"; part: SessionPart }
    | { type: "selectPackage"; packageId: string; includedPax: number }
    | { type: "setDay"; day: number | null }
    | { type: "setTime"; time: string }
    | { type: "setExtended"; extended: boolean }
    | { type: "clearSchedule" }
    | { type: "goToConfirm" }
    | { type: "backToSchedule" }
    | { type: "updateDraft"; patch: Partial<PortalDraftDetails> }
    | { type: "setGuests"; guests: PortalGuestCounts }
    | { type: "confirmBooking"; confirmation: PortalConfirmation };

export function createInitialFlowState(
    data: PortalInitialData,
): PortalFlowState {
    const firstPackage = data.packages[0];

    return {
        step: 1,
        sessionPart: "packages",
        draft: {
            packageId: firstPackage.id,
            day: null,
            time: "",
            extended: false,
            name: data.customer.fullName,
            email: "",
            guests: getDefaultGuests(firstPackage.includedPax),
            backdrops: ["Brown"],
            addonQuantities: {},
            occasion: "",
        },
        confirmation: null,
    };
}

export function portalFlowReducer(
    state: PortalFlowState,
    action: PortalFlowAction,
): PortalFlowState {
    if (action.type === "backToLink") {
        return { ...state, step: 1, sessionPart: "packages" };
    }

    if (action.type === "startSession") {
        return { ...state, step: 2, sessionPart: "packages" };
    }

    if (action.type === "setSessionPart") {
        return { ...state, sessionPart: action.part };
    }

    if (action.type === "selectPackage") {
        return {
            ...state,
            draft: {
                ...state.draft,
                packageId: action.packageId,
                day: null,
                time: "",
                extended: false,
                guests: getDefaultGuests(action.includedPax),
                backdrops: ["Brown"],
                addonQuantities: {},
                occasion: "",
            },
        };
    }

    if (action.type === "setDay") {
        return {
            ...state,
            draft: {
                ...state.draft,
                day: action.day,
                time: "",
                extended: false,
            },
        };
    }

    if (action.type === "setTime") {
        return {
            ...state,
            draft: {
                ...state.draft,
                time: action.time,
                extended: false,
            },
        };
    }

    if (action.type === "setExtended") {
        return {
            ...state,
            draft: { ...state.draft, extended: action.extended },
        };
    }

    if (action.type === "clearSchedule") {
        return {
            ...state,
            draft: {
                ...state.draft,
                day: null,
                time: "",
                extended: false,
            },
        };
    }

    if (action.type === "goToConfirm") {
        return { ...state, step: 3 };
    }

    if (action.type === "backToSchedule") {
        return { ...state, step: 2, sessionPart: "schedule" };
    }

    if (action.type === "updateDraft") {
        return {
            ...state,
            draft: { ...state.draft, ...action.patch },
        };
    }

    if (action.type === "setGuests") {
        return {
            ...state,
            draft: { ...state.draft, guests: action.guests },
        };
    }

    if (action.type === "confirmBooking") {
        return { ...state, step: 4, confirmation: action.confirmation };
    }

    return state;
}
