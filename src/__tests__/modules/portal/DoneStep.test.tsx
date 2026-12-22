import { render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import DoneStep from "@/modules/booking/portal/components/DoneStep";
import { createInitialFlowState } from "@/modules/booking/portal/portal.flow";

import { createPortalData } from "./portal.test-data";

afterEach(() => {
    vi.restoreAllMocks();
});

it("opens at the top so the booking celebration is on screen", () => {
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    const data = createPortalData();

    render(
        <DoneStep
            data={data}
            draft={createInitialFlowState(data).draft}
            confirmation={{ codes: ["RES-ABC234"], total: 50000 }}
        />,
    );

    expect(scrollTo).toHaveBeenCalledWith(0, 0);});
