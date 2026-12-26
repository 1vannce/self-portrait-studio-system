import { describe, expect, it } from "vitest";

import {
    createInitialFlowState,
    portalFlowReducer,
} from "@/modules/booking/portal/portal.flow";

import { createPortalData } from "./portal.test-data";

function createData() {
    return createPortalData();
}

describe("portalFlowReducer", () => {
    it("starts on the link check with the customer name prefilled", () => {
        const state = createInitialFlowState(createData());

        expect(state.step).toBe(1);
        expect(state.draft.name).toBe("Ana Reyes");
        expect(state.draft.packageId).toBe(createData().packages[0].id);
    });

    it("resets package-specific choices when switching packages", () => {
        const data = createData();
        const initial = createInitialFlowState(data);
        const withSchedule = portalFlowReducer(
            portalFlowReducer(initial, {
                type: "selectPackage",
                packageId: "squad",
                includedPax: 4,
            }),
            { type: "setDay", day: 16 },
        );
        const withTime = portalFlowReducer(withSchedule, {
            type: "setTime",
            time: "9:00 AM",
        });
        const switched = portalFlowReducer(withTime, {
            type: "selectPackage",
            packageId: "solo",
            includedPax: 2,
        });

        expect(switched.draft.guests.adults).toBe(2);
        expect(switched.draft.day).toBeNull();
        expect(switched.draft.time).toBe("");
        expect(switched.draft.backdrops).toEqual(["Brown"]);
        expect(switched.draft.addonQuantities).toEqual({});
    });

    it("moves through the flow and preserves the draft when returning", () => {
        const data = createData();
        let state = createInitialFlowState(data);
        state = portalFlowReducer(state, { type: "startSession" });
        state = portalFlowReducer(state, { type: "setSessionPart", part: "schedule" });
        state = portalFlowReducer(state, { type: "setDay", day: 16 });
        state = portalFlowReducer(state, { type: "setTime", time: "9:00 AM" });
        state = portalFlowReducer(state, { type: "setExtended", extended: true });
        state = portalFlowReducer(state, { type: "goToConfirm" });
        state = portalFlowReducer(state, {
            type: "updateDraft",
            patch: { email: "ana@example.com", addonQuantities: { print: 2 } },
        });

        expect(state.step).toBe(3);
        expect(state.draft.extended).toBe(true);

        const back = portalFlowReducer(state, { type: "backToSchedule" });
        expect(back.step).toBe(2);
        expect(back.sessionPart).toBe("schedule");
        expect(back.draft.day).toBe(16);
        expect(back.draft.time).toBe("9:00 AM");
        expect(back.draft.email).toBe("ana@example.com");

        const confirmed = portalFlowReducer(back, {
            type: "confirmBooking",
            confirmation: { codes: ["RES-ABC234", "RES-DEF567"], total: 100000 },
        });
        expect(confirmed.step).toBe(4);
        expect(confirmed.confirmation?.codes).toEqual(["RES-ABC234", "RES-DEF567"]);
    });
});
