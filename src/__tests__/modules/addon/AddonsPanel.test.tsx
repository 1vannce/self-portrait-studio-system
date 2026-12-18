import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const actionMocks = vi.hoisted(() => ({
    getAllAddonsAction: vi.fn(),
    deactivateAddonAction: vi.fn(),
    updateAddonAction: vi.fn(),
}));

vi.mock("@/modules/addon/addon.actions", () => actionMocks);

import AddonsPanel from "@/modules/addon/components/AddonsPanel";

const timestamp = new Date("2026-12-16T02:00:00Z");

const activeAddon = {
    id: "550e8400-e29b-41d4-a716-446655440000",
    name: "Extra print",
    description: "One additional 4R print.",
    price: "50.00",
    unit: "piece",
    allowsQuantity: true,
    isActive: true,
    createdAt: timestamp,
    updatedAt: timestamp,
};

const inactiveAddon = {
    ...activeAddon,
    id: "550e8400-e29b-41d4-a716-446655440001",
    name: "USB copy",
    allowsQuantity: false,
    isActive: false,
};

describe("AddonsPanel", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        actionMocks.getAllAddonsAction.mockResolvedValue({
            success: true,
            data: [activeAddon, inactiveAddon],
        });
        actionMocks.deactivateAddonAction.mockResolvedValue({
            success: true,
            data: { ...activeAddon, isActive: false },
        });
        actionMocks.updateAddonAction.mockResolvedValue({
            success: true,
            data: { ...inactiveAddon, isActive: true },
        });
    });

    it("loads add-ons and renders them in the table", async () => {
        render(<AddonsPanel notify={vi.fn()} />);

        expect(await screen.findByText("Extra print")).toBeTruthy();
        expect(screen.getByText("USB copy")).toBeTruthy();
        expect(screen.getByText("Any")).toBeTruthy();
        expect(screen.getByText("One only")).toBeTruthy();
        expect(screen.getByText("Active")).toBeTruthy();
        expect(screen.getByText("Inactive")).toBeTruthy();
    });

    it("deactivates an active add-on and updates the row", async () => {
        const notify = vi.fn();
        render(<AddonsPanel notify={notify} />);

        fireEvent.click(
            await screen.findByLabelText("Actions for Extra print"),
        );
        fireEvent.click(
            screen.getByRole("button", {
                name: "Deactivate",
            }),
        );

        await waitFor(() => {
            expect(actionMocks.deactivateAddonAction).toHaveBeenCalledWith(
                activeAddon.id,
            );
        });
        expect(actionMocks.updateAddonAction).not.toHaveBeenCalled();
        expect(screen.getAllByText("Reactivate")).toHaveLength(2);
        expect(notify).toHaveBeenCalledWith("Extra print deactivated");
    });

    it("reactivates an inactive add-on through the update action", async () => {
        const notify = vi.fn();
        render(<AddonsPanel notify={notify} />);

        fireEvent.click(await screen.findByLabelText("Actions for USB copy"));
        fireEvent.click(
            screen.getByRole("button", {
                name: "Reactivate",
            }),
        );

        await waitFor(() => {
            expect(actionMocks.updateAddonAction).toHaveBeenCalledWith(
                inactiveAddon.id,
                { isActive: true },
            );
        });
        expect(actionMocks.deactivateAddonAction).not.toHaveBeenCalled();
        expect(screen.getAllByText("Deactivate")).toHaveLength(2);
        expect(notify).toHaveBeenCalledWith("USB copy reactivated");
    });
});
