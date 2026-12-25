import {
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const actionMocks = vi.hoisted(() => ({
    createAddonAction: vi.fn(),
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

const newAddon = {
    ...activeAddon,
    id: "550e8400-e29b-41d4-a716-446655440002",
    name: "Canvas print",
    description: "One 8R canvas print.",
    price: "75.50",
    allowsQuantity: true,
};

function fillAddonForm(
    form: ReturnType<typeof within>,
    values: {
        name: string;
        description: string;
        price: string;
        unit: string;
    },
) {
    fireEvent.change(form.getByLabelText("Name"), {
        target: { value: values.name },
    });
    fireEvent.change(form.getByLabelText("Description"), {
        target: { value: values.description },
    });
    fireEvent.change(form.getByLabelText("Price (₱)"), {
        target: { value: values.price },
    });
    fireEvent.change(form.getByLabelText("Unit"), {
        target: { value: values.unit },
    });
}

describe("AddonsPanel", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        actionMocks.getAllAddonsAction.mockResolvedValue({
            success: true,
            data: [activeAddon, inactiveAddon],
        });
        actionMocks.createAddonAction.mockResolvedValue({
            success: true,
            data: newAddon,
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
        await waitFor(() => {
            expect(screen.getAllByText("Reactivate")).toHaveLength(2);
        });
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
        await waitFor(() => {
            expect(screen.getAllByText("Deactivate")).toHaveLength(2);
        });
        expect(notify).toHaveBeenCalledWith("USB copy reactivated");
    });

    it("creates an add-on through the editor dialog", async () => {
        const notify = vi.fn();
        render(<AddonsPanel notify={notify} />);

        fireEvent.click(
            await screen.findByRole("button", { name: "Add add-on" }),
        );

        const dialog = screen.getByRole("dialog");
        const form = within(dialog);

        fillAddonForm(form, {
            name: "  Canvas print  ",
            description: "One 8R canvas print.",
            price: "75.5",
            unit: "piece",
        });
        fireEvent.click(
            form.getByRole("checkbox", { name: /allow quantities/i }),
        );
        fireEvent.click(form.getByRole("button", { name: "Add add-on" }));

        await waitFor(() => {
            expect(actionMocks.createAddonAction).toHaveBeenCalledWith({
                name: "Canvas print",
                description: "One 8R canvas print.",
                price: "75.50",
                unit: "piece",
                allowsQuantity: true,
            });
        });
        await waitFor(() => {
            expect(screen.queryByRole("dialog")).toBeNull();
        });
        expect(await screen.findByText("Canvas print")).toBeTruthy();
        expect(notify).toHaveBeenCalledWith("Canvas print added");
    });

    it("edits an add-on through the editor dialog", async () => {
        const notify = vi.fn();
        const editedAddon = {
            ...activeAddon,
            name: "Fine print",
            price: "60.00",
            allowsQuantity: false,
        };
        actionMocks.updateAddonAction.mockResolvedValueOnce({
            success: true,
            data: editedAddon,
        });
        render(<AddonsPanel notify={notify} />);

        const actionMenu = (
            await screen.findByLabelText("Actions for Extra print")
        ).closest("details");
        expect(actionMenu).toBeTruthy();
        fireEvent.click(
            within(actionMenu as HTMLElement).getByRole("button", {
                name: "Edit",
            }),
        );

        const dialog = screen.getByRole("dialog");
        const form = within(dialog);

        expect(
            (form.getByLabelText("Name") as HTMLInputElement).value,
        ).toBe("Extra print");
        expect(
            (form.getByLabelText("Price (₱)") as HTMLInputElement).value,
        ).toBe("50.00");
        expect(
            (form.getByRole("checkbox", {
                name: /allow quantities/i,
            }) as HTMLInputElement).checked,
        ).toBe(true);

        fireEvent.change(form.getByLabelText("Name"), {
            target: { value: "Fine print" },
        });
        fireEvent.change(form.getByLabelText("Price (₱)"), {
            target: { value: "60" },
        });
        fireEvent.click(
            form.getByRole("checkbox", { name: /allow quantities/i }),
        );
        fireEvent.click(
            form.getByRole("button", { name: "Save changes" }),
        );

        await waitFor(() => {
            expect(actionMocks.updateAddonAction).toHaveBeenCalledWith(
                activeAddon.id,
                {
                    name: "Fine print",
                    description: activeAddon.description,
                    price: "60.00",
                    unit: activeAddon.unit,
                    allowsQuantity: false,
                },
            );
        });
        await waitFor(() => {
            expect(screen.queryByRole("dialog")).toBeNull();
        });
        expect(await screen.findByText("Fine print")).toBeTruthy();
        expect(notify).toHaveBeenCalledWith("Fine print updated");
    });

    it("shows validation errors without calling the create action", async () => {
        render(<AddonsPanel notify={vi.fn()} />);

        fireEvent.click(
            await screen.findByRole("button", { name: "Add add-on" }),
        );

        const dialog = screen.getByRole("dialog");
        const form = within(dialog);

        fireEvent.click(form.getByRole("button", { name: "Add add-on" }));

        expect(await form.findByText("Name is required.")).toBeTruthy();
        expect(form.getByText("Description is required.")).toBeTruthy();
        expect(form.getByText("Unit is required.")).toBeTruthy();
        expect(form.getByLabelText("Name").getAttribute("aria-invalid")).toBe(
            "true",
        );
        expect(actionMocks.createAddonAction).not.toHaveBeenCalled();
        expect(screen.getByRole("dialog")).toBeTruthy();
    });

    it("keeps the dialog open and shows server errors", async () => {
        actionMocks.createAddonAction.mockResolvedValueOnce({
            success: false,
            code: "VALIDATION_ERROR",
            error: "An add-on with this name already exists.",
            fieldErrors: {
                name: ["An add-on with this name already exists."],
            },
        });
        render(<AddonsPanel notify={vi.fn()} />);

        fireEvent.click(
            await screen.findByRole("button", { name: "Add add-on" }),
        );

        const dialog = screen.getByRole("dialog");
        const form = within(dialog);

        fillAddonForm(form, {
            name: "Canvas print",
            description: "One 8R canvas print.",
            price: "75.50",
            unit: "piece",
        });
        fireEvent.click(form.getByRole("button", { name: "Add add-on" }));

        const alert = await form.findByRole("alert");
        expect(alert.textContent).toBe(
            "An add-on with this name already exists.",
        );
        expect(
            (form.getByLabelText("Name") as HTMLInputElement).value,
        ).toBe("Canvas print");
        expect(form.getByLabelText("Name").getAttribute("aria-invalid")).toBe(
            "true",
        );
        expect(screen.getByRole("dialog")).toBeTruthy();
    });

    it("handles a failed create request without closing the dialog", async () => {
        actionMocks.createAddonAction.mockRejectedValueOnce(
            new Error("network"),
        );
        render(<AddonsPanel notify={vi.fn()} />);

        fireEvent.click(
            await screen.findByRole("button", { name: "Add add-on" }),
        );

        const dialog = screen.getByRole("dialog");
        const form = within(dialog);

        fillAddonForm(form, {
            name: "Canvas print",
            description: "One 8R canvas print.",
            price: "75.50",
            unit: "piece",
        });
        fireEvent.click(form.getByRole("button", { name: "Add add-on" }));

        const alert = await form.findByRole("alert");
        expect(alert.textContent).toBe(
            "Unable to save the add-on. Please try again.",
        );
        expect(screen.getByRole("dialog")).toBeTruthy();
    });

    it("disables the form while a save is pending and closes on cancel", async () => {
        let resolveCreate: (value: unknown) => void = () => {};
        actionMocks.createAddonAction.mockImplementationOnce(
            () =>
                new Promise((resolve) => {
                    resolveCreate = resolve;
                }),
        );
        render(<AddonsPanel notify={vi.fn()} />);

        fireEvent.click(
            await screen.findByRole("button", { name: "Add add-on" }),
        );

        const dialog = screen.getByRole("dialog");
        const form = within(dialog);

        fillAddonForm(form, {
            name: "Canvas print",
            description: "One 8R canvas print.",
            price: "75.50",
            unit: "piece",
        });
        fireEvent.click(form.getByRole("button", { name: "Add add-on" }));

        await waitFor(() => {
            expect(actionMocks.createAddonAction).toHaveBeenCalledTimes(1);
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
                    name: "Close add-on editor",
                }) as HTMLButtonElement
            ).disabled,
        ).toBe(true);

        resolveCreate({ success: true, data: newAddon });

        await waitFor(() => {
            expect(screen.queryByRole("dialog")).toBeNull();
        });

        fireEvent.click(screen.getByRole("button", { name: "Add add-on" }));
        fireEvent.click(
            within(screen.getByRole("dialog")).getByRole("button", {
                name: "Cancel",
            }),
        );
        expect(screen.queryByRole("dialog")).toBeNull();
    });
});
