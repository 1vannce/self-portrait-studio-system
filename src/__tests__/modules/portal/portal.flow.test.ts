import { describe, expect, it } from "vitest";

import { getPortalFixtureData } from "@/modules/portal/portal.fixture";
import {
    createInitialFlowState,
    portalFlowReducer,
} from "@/modules/portal/portal.flow";

function createData() {
    return getPortalFixtureData({
        mapboxToken: "",
        messengerUrl: "https://m.me/",
    });
}

describe("portalFlowReducer", () => {
    it("starts on the link check with the customer name prefilled", () => {
        const state = createInitialFlowState(createData());

        expect(state.step).toBe(1);
        expect(state.draft.name).toBe("Ana Reyes");
        expect(state.draft.packageId).toBe("solo");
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
            time: "9:15 AM",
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
        expect(switched.draft.addonIds).toEqual([]);
    });

    it("moves through the flow and preserves the draft when returning", () => {
        const data = createData();
        let state = createInitialFlowState(data);
        state = portalFlowReducer(state, { type: "startSession" });
        state = portalFlowReducer(state, { type: "setSessionPart", part: "schedule" });
        state = portalFlowReducer(state, { type: "setDay", day: 16 });
        state = portalFlowReducer(state, { type: "setTime", time: "9:15 AM" });
        state = portalFlowReducer(state, { type: "setExtended", extended: true });
        state = portalFlowReducer(state, { type: "goToConfirm" });
        state = portalFlowReducer(state, {
            type: "updateDraft",
            patch: { email: "ana@example.com", addonIds: ["print"] },
        });

        expect(state.step).toBe(3);
        expect(state.draft.extended).toBe(true);

        const back = portalFlowReducer(state, { type: "backToSchedule" });
        expect(back.step).toBe(2);
        expect(back.sessionPart).toBe("schedule");
        expect(back.draft.day).toBe(16);
        expect(back.draft.time).toBe("9:15 AM");
        expect(back.draft.email).toBe("ana@example.com");

        const confirmed = portalFlowReducer(back, { type: "confirmBooking" });
        expect(confirmed.step).toBe(4);
    });
});
