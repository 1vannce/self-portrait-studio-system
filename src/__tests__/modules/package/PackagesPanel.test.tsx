import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const actionMocks = vi.hoisted(() => ({
    getAllPackagesAction: vi.fn(),
    deactivatePackageAction: vi.fn(),
    updatePackageAction: vi.fn(),
}));

vi.mock("@/modules/package/package.actions", () => actionMocks);

import PackagesPanel from "@/modules/package/components/PackagesPanel";

const timestamp = new Date("2026-12-16T02:00:00Z");

const activePackage = {
    id: "550e8400-e29b-41d4-a716-446655440000",
    name: "Solo/Duo",
    inclusions: "2 prints, 5 soft copies",
    isQuoteOnly: false,
    price: "500.00",
    maxPax: 8,
    includedPax: 1,
    sessionMin: 15,
    selectionMin: 10,
    overtimeIntervalMin: 15,
    overtimeRate: "150.00",
    isActive: true,
    createdAt: timestamp,
    updatedAt: timestamp,
};

const inactivePackage = {
    ...activePackage,
    id: "550e8400-e29b-41d4-a716-446655440001",
    name: "Squad",
    price: "800.00",
    isActive: false,
};

describe("PackagesPanel", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        actionMocks.getAllPackagesAction.mockResolvedValue({
            success: true,
            data: [activePackage, inactivePackage],
        });
        actionMocks.deactivatePackageAction.mockResolvedValue({
            success: true,
            data: { ...activePackage, isActive: false },
        });
        actionMocks.updatePackageAction.mockResolvedValue({
            success: true,
            data: { ...inactivePackage, isActive: true },
        });
    });

    it("loads packages and renders them in the table", async () => {
        render(<PackagesPanel notify={vi.fn()} />);

        expect(await screen.findByText("Solo/Duo")).toBeTruthy();
        expect(screen.getByText("Squad")).toBeTruthy();
        expect(screen.getByText("₱500")).toBeTruthy();
        expect(screen.getByText("₱800")).toBeTruthy();
        expect(screen.getByText("Active")).toBeTruthy();
        expect(screen.getByText("Inactive")).toBeTruthy();
        expect(screen.getByText("Overtime rule")).toBeTruthy();
    });

    it("deactivates an active package and updates the row", async () => {
        const notify = vi.fn();
        render(<PackagesPanel notify={notify} />);

        fireEvent.click(
            await screen.findByLabelText("Actions for Solo/Duo"),
        );
        fireEvent.click(
            screen.getByRole("button", {
                name: "Deactivate",
            }),
        );

        await waitFor(() => {
            expect(actionMocks.deactivatePackageAction).toHaveBeenCalledWith(
                activePackage.id,
            );
        });
        expect(actionMocks.updatePackageAction).not.toHaveBeenCalled();
        expect(screen.getAllByText("Reactivate")).toHaveLength(2);
        expect(notify).toHaveBeenCalledWith("Solo/Duo deactivated");
    });

    it("reactivates an inactive package through the update action", async () => {
        const notify = vi.fn();
        render(<PackagesPanel notify={notify} />);

        fireEvent.click(await screen.findByLabelText("Actions for Squad"));
        fireEvent.click(
            screen.getByRole("button", {
                name: "Reactivate",
            }),
        );

        await waitFor(() => {
            expect(actionMocks.updatePackageAction).toHaveBeenCalledWith(
                inactivePackage.id,
                { isActive: true },
            );
        });
        expect(actionMocks.deactivatePackageAction).not.toHaveBeenCalled();
        expect(screen.getAllByText("Deactivate")).toHaveLength(2);
        expect(notify).toHaveBeenCalledWith("Squad reactivated");
    });
});
