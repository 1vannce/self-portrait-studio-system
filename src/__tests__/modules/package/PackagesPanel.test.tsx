import {
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const actionMocks = vi.hoisted(() => ({
    getAllPackagesAction: vi.fn(),
    deactivatePackageAction: vi.fn(),
    createPackageAction: vi.fn(),
    updatePackageAction: vi.fn(),
    updatePackageOvertimeAction: vi.fn(),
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

const createdPackage = {
    ...activePackage,
    id: "550e8400-e29b-41d4-a716-446655440002",
    name: "Family",
    inclusions: "4 prints, 10 soft copies",
    price: "1200.00",
    maxPax: 10,
    includedPax: 4,
    sessionMin: 45,
    selectionMin: 15,
};

const createdQuotePackage = {
    ...activePackage,
    id: "550e8400-e29b-41d4-a716-446655440003",
    name: "Event Custom",
    inclusions: "Custom event coverage",
    isQuoteOnly: true,
    price: null,
    maxPax: 20,
    includedPax: 1,
    sessionMin: null,
    selectionMin: 30,
};

function fillPackageForm(
    form: ReturnType<typeof within>,
    values: {
        name: string;
        inclusions: string;
        maxPax: string;
        includedPax: string;
        selectionMin: string;
    },
    fixed?: { price: string; sessionMin: string },
) {
    fireEvent.change(form.getByLabelText("Name"), {
        target: { value: values.name },
    });
    fireEvent.change(form.getByLabelText("Inclusions"), {
        target: { value: values.inclusions },
    });
    fireEvent.change(form.getByLabelText("Maximum guests"), {
        target: { value: values.maxPax },
    });
    fireEvent.change(form.getByLabelText("Included guests"), {
        target: { value: values.includedPax },
    });
    fireEvent.change(form.getByLabelText("Selection time (min)"), {
        target: { value: values.selectionMin },
    });

    if (fixed !== undefined) {
        fireEvent.change(form.getByLabelText("Price (₱)"), {
            target: { value: fixed.price },
        });
        fireEvent.change(form.getByLabelText("Session length (min)"), {
            target: { value: fixed.sessionMin },
        });
    }
}

describe("PackagesPanel", () => {
    beforeEach(() => {
        vi.resetAllMocks();
        actionMocks.getAllPackagesAction.mockResolvedValue({
            success: true,
            data: [activePackage, inactivePackage],
        });
        actionMocks.deactivatePackageAction.mockResolvedValue({
            success: true,
            data: { ...activePackage, isActive: false },
        });
        actionMocks.createPackageAction.mockResolvedValue({
            success: true,
            data: createdPackage,
        });
        actionMocks.updatePackageAction.mockResolvedValue({
            success: true,
            data: { ...inactivePackage, isActive: true },
        });
        actionMocks.updatePackageOvertimeAction.mockResolvedValue({
            success: true,
            data: [
                { ...activePackage, overtimeRate: "200.00", overtimeIntervalMin: 30 },
                { ...inactivePackage, overtimeRate: "200.00", overtimeIntervalMin: 30 },
            ],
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
        await waitFor(() => {
            expect(screen.getAllByText("Reactivate")).toHaveLength(2);
        });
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
        await waitFor(() => {
            expect(screen.getAllByText("Deactivate")).toHaveLength(2);
        });
        expect(notify).toHaveBeenCalledWith("Squad reactivated");
    });

    it("creates a fixed-price package through the editor dialog", async () => {
        const notify = vi.fn();
        render(<PackagesPanel notify={notify} />);

        fireEvent.click(
            await screen.findByRole("button", { name: "Add package" }),
        );

        const dialog = screen.getByRole("dialog");
        const form = within(dialog);

        fillPackageForm(
            form,
            {
                name: "  Family  ",
                inclusions: "  4 prints, 10 soft copies  ",
                maxPax: "10",
                includedPax: "4",
                selectionMin: "15",
            },
            { price: "1200", sessionMin: "45" },
        );
        expect(form.queryByLabelText("Overtime rate (₱)")).toBeNull();
        fireEvent.click(form.getByRole("button", { name: "Add package" }));

        await waitFor(() => {
            expect(actionMocks.createPackageAction).toHaveBeenCalledWith({
                name: "Family",
                inclusions: "4 prints, 10 soft copies",
                isQuoteOnly: false,
                price: "1200.00",
                maxPax: 10,
                includedPax: 4,
                sessionMin: 45,
                selectionMin: 15,
                overtimeIntervalMin: 15,
                overtimeRate: "150.00",
            });
        });
        await waitFor(() => {
            expect(screen.queryByRole("dialog")).toBeNull();
        });
        expect(await screen.findByText("Family")).toBeTruthy();
        expect(notify).toHaveBeenCalledWith("Family added");
    });

    it("creates a quote-only package with hidden price and session fields", async () => {
        const notify = vi.fn();
        actionMocks.createPackageAction.mockResolvedValueOnce({
            success: true,
            data: createdQuotePackage,
        });
        render(<PackagesPanel notify={notify} />);

        fireEvent.click(
            await screen.findByRole("button", { name: "Add package" }),
        );

        const dialog = screen.getByRole("dialog");
        const form = within(dialog);

        fireEvent.click(
            form.getByRole("checkbox", { name: /quote-only package/i }),
        );
        expect(form.queryByLabelText("Price (₱)")).toBeNull();
        expect(form.queryByLabelText("Session length (min)")).toBeNull();
        expect(
            form.getByText(/and are not stored for this package/i),
        ).toBeTruthy();

        fillPackageForm(form, {
            name: "Event Custom",
            inclusions: "Custom event coverage",
            maxPax: "20",
            includedPax: "1",
            selectionMin: "30",
        });
        fireEvent.click(form.getByRole("button", { name: "Add package" }));

        await waitFor(() => {
            expect(actionMocks.createPackageAction).toHaveBeenCalledWith({
                name: "Event Custom",
                inclusions: "Custom event coverage",
                isQuoteOnly: true,
                price: null,
                maxPax: 20,
                includedPax: 1,
                sessionMin: null,
                selectionMin: 30,
                overtimeIntervalMin: 15,
                overtimeRate: "150.00",
            });
        });
        await waitFor(() => {
            expect(screen.queryByRole("dialog")).toBeNull();
        });
        expect(await screen.findByText("Event Custom")).toBeTruthy();
        expect(notify).toHaveBeenCalledWith("Event Custom added");
    });

    it("asks for the initial overtime rule when creating the first package", async () => {
        const notify = vi.fn();
        const firstPackage = {
            ...createdPackage,
            overtimeIntervalMin: 30,
            overtimeRate: "200.00",
        };
        actionMocks.getAllPackagesAction.mockResolvedValue({
            success: true,
            data: [],
        });
        actionMocks.createPackageAction.mockResolvedValueOnce({
            success: true,
            data: firstPackage,
        });
        render(<PackagesPanel notify={notify} />);

        fireEvent.click(
            await screen.findByRole("button", { name: "Add package" }),
        );

        const dialog = screen.getByRole("dialog");
        const form = within(dialog);

        expect(form.getByLabelText("Overtime rate (₱)")).toBeTruthy();
        fillPackageForm(
            form,
            {
                name: "Family",
                inclusions: "4 prints, 10 soft copies",
                maxPax: "10",
                includedPax: "4",
                selectionMin: "15",
            },
            { price: "1200", sessionMin: "45" },
        );
        fireEvent.change(form.getByLabelText("Overtime rate (₱)"), {
            target: { value: "200" },
        });
        fireEvent.change(form.getByLabelText("Overtime interval (min)"), {
            target: { value: "30" },
        });
        fireEvent.click(form.getByRole("button", { name: "Add package" }));

        await waitFor(() => {
            expect(actionMocks.createPackageAction).toHaveBeenCalledWith(
                expect.objectContaining({
                    overtimeIntervalMin: 30,
                    overtimeRate: "200.00",
                }),
            );
        });
        await waitFor(() => {
            expect(screen.queryByRole("dialog")).toBeNull();
        });
        const footer = document.querySelector(".overtime-rule");
        expect(footer?.textContent).toContain("₱200");
        expect(footer?.textContent).toContain("30 minutes");
        expect(notify).toHaveBeenCalledWith("Family added");
    });

    it("edits a package through the editor dialog without per-package overtime fields", async () => {
        const notify = vi.fn();
        const editedPackage = {
            ...activePackage,
            name: "Solo/Duo Plus",
            price: "650.00",
        };
        actionMocks.updatePackageAction.mockResolvedValueOnce({
            success: true,
            data: editedPackage,
        });
        render(<PackagesPanel notify={notify} />);

        const actionMenu = (
            await screen.findByLabelText("Actions for Solo/Duo")
        ).closest("details");
        expect(actionMenu).toBeTruthy();
        fireEvent.click(
            within(actionMenu as HTMLElement).getByRole("button", {
                name: "Edit",
            }),
        );

        const dialog = screen.getByRole("dialog");
        const form = within(dialog);

        expect(form.queryByLabelText("Overtime rate (₱)")).toBeNull();
        expect((form.getByLabelText("Name") as HTMLInputElement).value).toBe(
            "Solo/Duo",
        );
        expect(
            (form.getByLabelText("Price (₱)") as HTMLInputElement).value,
        ).toBe("500.00");
        expect(
            (form.getByLabelText("Session length (min)") as HTMLInputElement)
                .value,
        ).toBe("15");

        fireEvent.change(form.getByLabelText("Name"), {
            target: { value: "Solo/Duo Plus" },
        });
        fireEvent.change(form.getByLabelText("Price (₱)"), {
            target: { value: "650" },
        });
        fireEvent.click(
            form.getByRole("button", { name: "Save changes" }),
        );

        await waitFor(() => {
            expect(actionMocks.updatePackageAction).toHaveBeenCalledWith(
                activePackage.id,
                {
                    name: "Solo/Duo Plus",
                    inclusions: "2 prints, 5 soft copies",
                    isQuoteOnly: false,
                    price: "650.00",
                    maxPax: 8,
                    includedPax: 1,
                    sessionMin: 15,
                    selectionMin: 10,
                },
            );
        });
        await waitFor(() => {
            expect(screen.queryByRole("dialog")).toBeNull();
        });
        expect(await screen.findByText("Solo/Duo Plus")).toBeTruthy();
        expect(notify).toHaveBeenCalledWith("Solo/Duo Plus updated");
    });

    it("edits a quote-only package into a fixed-price package", async () => {
        const notify = vi.fn();
        const quoteOnlyPackage = {
            ...activePackage,
            id: "550e8400-e29b-41d4-a716-446655440004",
            name: "Custom Package",
            inclusions: "Quote-only session",
            isQuoteOnly: true,
            price: null,
            sessionMin: null,
        };
        const fixedPackage = {
            ...quoteOnlyPackage,
            isQuoteOnly: false,
            price: "900.00",
            sessionMin: 30,
        };
        actionMocks.getAllPackagesAction.mockResolvedValue({
            success: true,
            data: [quoteOnlyPackage],
        });
        actionMocks.updatePackageAction.mockResolvedValueOnce({
            success: true,
            data: fixedPackage,
        });
        render(<PackagesPanel notify={notify} />);

        const actionMenu = (
            await screen.findByLabelText("Actions for Custom Package")
        ).closest("details");
        expect(actionMenu).toBeTruthy();
        fireEvent.click(
            within(actionMenu as HTMLElement).getByRole("button", {
                name: "Edit",
            }),
        );

        const dialog = screen.getByRole("dialog");
        const form = within(dialog);
        const quoteCheckbox = form.getByRole("checkbox", {
            name: /quote-only package/i,
        }) as HTMLInputElement;

        expect(quoteCheckbox.checked).toBe(true);
        expect(form.queryByLabelText("Price (₱)")).toBeNull();
        fireEvent.click(quoteCheckbox);
        fireEvent.change(form.getByLabelText("Price (₱)"), {
            target: { value: "900" },
        });
        fireEvent.change(form.getByLabelText("Session length (min)"), {
            target: { value: "30" },
        });
        fireEvent.click(
            form.getByRole("button", { name: "Save changes" }),
        );

        await waitFor(() => {
            expect(actionMocks.updatePackageAction).toHaveBeenCalledWith(
                quoteOnlyPackage.id,
                {
                    name: "Custom Package",
                    inclusions: "Quote-only session",
                    isQuoteOnly: false,
                    price: "900.00",
                    maxPax: 8,
                    includedPax: 1,
                    sessionMin: 30,
                    selectionMin: 10,
                },
            );
        });
        await waitFor(() => {
            expect(notify).toHaveBeenCalledWith("Custom Package updated");
        });
        expect(screen.getByText("Custom Package")).toBeTruthy();
    });

    it("shows validation errors and cross-field pax errors without calling create", async () => {
        render(<PackagesPanel notify={vi.fn()} />);

        fireEvent.click(
            await screen.findByRole("button", { name: "Add package" }),
        );

        const dialog = screen.getByRole("dialog");
        const form = within(dialog);

        fireEvent.click(form.getByRole("button", { name: "Add package" }));
        expect(await form.findByText("Name is required.")).toBeTruthy();
        expect(form.getAllByText("This field is required.").length).toBeGreaterThan(
            0,
        );
        expect(actionMocks.createPackageAction).not.toHaveBeenCalled();

        fillPackageForm(
            form,
            {
                name: "Family",
                inclusions: "4 prints, 10 soft copies",
                maxPax: "2",
                includedPax: "4",
                selectionMin: "15",
            },
            { price: "1200", sessionMin: "45" },
        );
        fireEvent.click(form.getByRole("button", { name: "Add package" }));

        expect(
            await form.findByText(
                "Included guests cannot be more than the maximum guests.",
            ),
        ).toBeTruthy();
        expect(actionMocks.createPackageAction).not.toHaveBeenCalled();
        expect(screen.getByRole("dialog")).toBeTruthy();
    });

    it("keeps the package dialog open and shows server field errors", async () => {
        actionMocks.createPackageAction.mockResolvedValueOnce({
            success: false,
            code: "VALIDATION_ERROR",
            error: "Enter a price for a fixed-price package.",
            fieldErrors: {
                price: ["Enter a price for a fixed-price package."],
            },
        });
        render(<PackagesPanel notify={vi.fn()} />);

        fireEvent.click(
            await screen.findByRole("button", { name: "Add package" }),
        );

        const dialog = screen.getByRole("dialog");
        const form = within(dialog);

        fillPackageForm(
            form,
            {
                name: "Family",
                inclusions: "4 prints, 10 soft copies",
                maxPax: "10",
                includedPax: "4",
                selectionMin: "15",
            },
            { price: "1200", sessionMin: "45" },
        );
        fireEvent.click(form.getByRole("button", { name: "Add package" }));

        const alert = await form.findByRole("alert");
        expect(alert.textContent).toBe(
            "Enter a price for a fixed-price package.",
        );
        expect((form.getByLabelText("Name") as HTMLInputElement).value).toBe(
            "Family",
        );
        expect(
            form.getByLabelText("Price (₱)").getAttribute("aria-invalid"),
        ).toBe("true");
        expect(screen.getByRole("dialog")).toBeTruthy();
    });

    it("handles a failed package save without closing the dialog", async () => {
        actionMocks.createPackageAction.mockRejectedValueOnce(
            new Error("network"),
        );
        render(<PackagesPanel notify={vi.fn()} />);

        fireEvent.click(
            await screen.findByRole("button", { name: "Add package" }),
        );

        const dialog = screen.getByRole("dialog");
        const form = within(dialog);

        fillPackageForm(
            form,
            {
                name: "Family",
                inclusions: "4 prints, 10 soft copies",
                maxPax: "10",
                includedPax: "4",
                selectionMin: "15",
            },
            { price: "1200", sessionMin: "45" },
        );
        fireEvent.click(form.getByRole("button", { name: "Add package" }));

        const alert = await form.findByRole("alert");
        expect(alert.textContent).toBe(
            "Unable to save the package. Please try again.",
        );
        expect(screen.getByRole("dialog")).toBeTruthy();
    });

    it("disables the package form while saving and closes on cancel", async () => {
        let resolveCreate: (value: unknown) => void = () => {};
        actionMocks.createPackageAction.mockImplementationOnce(
            () =>
                new Promise((resolve) => {
                    resolveCreate = resolve;
                }),
        );
        render(<PackagesPanel notify={vi.fn()} />);

        fireEvent.click(
            await screen.findByRole("button", { name: "Add package" }),
        );

        const dialog = screen.getByRole("dialog");
        const form = within(dialog);

        fillPackageForm(
            form,
            {
                name: "Family",
                inclusions: "4 prints, 10 soft copies",
                maxPax: "10",
                includedPax: "4",
                selectionMin: "15",
            },
            { price: "1200", sessionMin: "45" },
        );
        fireEvent.click(form.getByRole("button", { name: "Add package" }));

        await waitFor(() => {
            expect(actionMocks.createPackageAction).toHaveBeenCalledTimes(1);
        });
        expect(
            (form.getByRole("button", { name: "Saving…" }) as HTMLButtonElement)
                .disabled,
        ).toBe(true);
        expect(
            (form.getByRole("button", { name: "Cancel" }) as HTMLButtonElement)
                .disabled,
        ).toBe(true);
        expect(
            (
                form.getByRole("button", {
                    name: "Close package editor",
                }) as HTMLButtonElement
            ).disabled,
        ).toBe(true);

        resolveCreate({ success: true, data: createdPackage });

        await waitFor(() => {
            expect(screen.queryByRole("dialog")).toBeNull();
        });

        fireEvent.click(screen.getByRole("button", { name: "Add package" }));
        fireEvent.click(
            within(screen.getByRole("dialog")).getByRole("button", {
                name: "Cancel",
            }),
        );
        expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("edits the global overtime rule for every package", async () => {
        const notify = vi.fn();
        render(<PackagesPanel notify={notify} />);

        fireEvent.click(
            await screen.findByRole("button", {
                name: "Edit overtime rule",
            }),
        );

        const dialog = screen.getByRole("dialog");
        const form = within(dialog);

        expect(
            (form.getByLabelText("Overtime rate (₱)") as HTMLInputElement)
                .value,
        ).toBe("150.00");
        expect(
            (form.getByLabelText("Overtime interval (min)") as HTMLInputElement)
                .value,
        ).toBe("15");

        fireEvent.change(form.getByLabelText("Overtime rate (₱)"), {
            target: { value: "200" },
        });
        fireEvent.change(form.getByLabelText("Overtime interval (min)"), {
            target: { value: "30" },
        });
        fireEvent.click(
            form.getByRole("button", { name: "Save overtime rule" }),
        );

        await waitFor(() => {
            expect(actionMocks.updatePackageOvertimeAction).toHaveBeenCalledWith(
                {
                    overtimeIntervalMin: 30,
                    overtimeRate: "200.00",
                },
            );
        });
        await waitFor(() => {
            expect(screen.queryByRole("dialog")).toBeNull();
        });
        const footer = document.querySelector(".overtime-rule");
        expect(footer?.textContent).toContain("₱200");
        expect(footer?.textContent).toContain("30 minutes");
        expect(notify).toHaveBeenCalledWith("Overtime rule updated");
    });

    it("validates the overtime rule before calling the action", async () => {
        render(<PackagesPanel notify={vi.fn()} />);

        fireEvent.click(
            await screen.findByRole("button", {
                name: "Edit overtime rule",
            }),
        );

        const dialog = screen.getByRole("dialog");
        const form = within(dialog);

        fireEvent.change(form.getByLabelText("Overtime rate (₱)"), {
            target: { value: "invalid" },
        });
        fireEvent.change(form.getByLabelText("Overtime interval (min)"), {
            target: { value: "0" },
        });
        fireEvent.click(
            form.getByRole("button", { name: "Save overtime rule" }),
        );

        expect(
            await form.findByText(
                "Enter a non-negative amount with up to 2 decimal places.",
            ),
        ).toBeTruthy();
        expect(
            form.getByText("Overtime interval must be at least 1."),
        ).toBeTruthy();
        expect(
            actionMocks.updatePackageOvertimeAction,
        ).not.toHaveBeenCalled();
        expect(screen.getByRole("dialog")).toBeTruthy();
    });
});
