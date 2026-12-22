import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { StaffRecord } from "@/components/types/front-desk.types";

const actionMocks = vi.hoisted(() => ({
    getAllStaffAction: vi.fn(),
    deactivateStaffAction: vi.fn(),
    updateStaffAction: vi.fn(),
    createStaffAction: vi.fn(),
}));

const frontDeskState = vi.hoisted(() => ({
    current: {
        role: "Admin",
        isLoading: false,
        signedIn: "Studio Staff",
        staffId: "550e8400-e29b-41d4-a716-446655440000",
        notify: vi.fn(),
    },
}));

vi.mock("@/components/shell/useFrontDesk", () => ({
    useFrontDesk: () => frontDeskState.current,
}));
vi.mock("@/modules/staff/staff.actions", () => actionMocks);

import StaffAccountsView from "@/modules/staff/components/StaffAccountsView";

const timestamp = new Date("2026-12-16T02:00:00Z");

const adminRecord: StaffRecord = {
    id: "550e8400-e29b-41d4-a716-446655440000",
    fullName: "Studio Staff",
    email: "admin@example.com",
    role: "admin",
    isActive: true,
    createdAt: timestamp,
    updatedAt: timestamp,
};

const activeStaffRecord: StaffRecord = {
    id: "550e8400-e29b-41d4-a716-446655440001",
    fullName: "Front Desk Staff",
    email: "frontdesk@example.com",
    role: "staff",
    isActive: true,
    createdAt: timestamp,
    updatedAt: timestamp,
};

const inactiveStaffRecord: StaffRecord = {
    id: "550e8400-e29b-41d4-a716-446655440002",
    fullName: "Former Staff",
    email: "former@example.com",
    role: "staff",
    isActive: false,
    createdAt: timestamp,
    updatedAt: timestamp,
};

describe("StaffAccountsView", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        frontDeskState.current = {
            role: "Admin",
            isLoading: false,
            signedIn: "Studio Staff",
        staffId: "550e8400-e29b-41d4-a716-446655440000",
            notify: vi.fn(),
        };
        actionMocks.getAllStaffAction.mockResolvedValue({
            success: true,
            data: [adminRecord, activeStaffRecord, inactiveStaffRecord],
        });
        actionMocks.deactivateStaffAction.mockResolvedValue({
            success: true,
            data: { ...activeStaffRecord, isActive: false },
        });
        actionMocks.updateStaffAction.mockResolvedValue({
            success: true,
            data: { ...inactiveStaffRecord, isActive: true },
        });
    });

    it("renders the fixed card skeleton while the workspace shell is loading", () => {
        frontDeskState.current = {
            ...frontDeskState.current,
            isLoading: true,
        };

        const { container } = render(<StaffAccountsView />);

        expect(
            container.querySelector(
                ".staff-card .staff-table-body .staff-skeleton",
            ),
        ).toBeTruthy();
        expect(
            screen.getByRole("heading", { name: "Staff accounts" }),
        ).toBeTruthy();
        expect(
            container.querySelectorAll(".staff-skeleton thead th"),
        ).toHaveLength(5);
        expect(
            container.querySelector(".staff-card[aria-busy='true']"),
        ).toBeTruthy();
        expect(actionMocks.getAllStaffAction).not.toHaveBeenCalled();
    });

    it("renders the fixed card skeleton while staff are being fetched", async () => {
        let resolveAction: ((value: unknown) => void) | undefined;
        actionMocks.getAllStaffAction.mockReturnValueOnce(
            new Promise((resolve) => {
                resolveAction = resolve;
            }),
        );

        const { container } = render(<StaffAccountsView />);

        await waitFor(() => {
            expect(actionMocks.getAllStaffAction).toHaveBeenCalled();
        });
        expect(
            container.querySelector(
                ".staff-card .staff-table-body .staff-skeleton",
            ),
        ).toBeTruthy();
        expect(screen.queryByText("No staff accounts yet")).toBeNull();

        resolveAction?.({
            success: true,
            data: [adminRecord, activeStaffRecord],
        });
        expect(await screen.findByText("Front Desk Staff")).toBeTruthy();
        expect(container.querySelector(".staff-skeleton")).toBeNull();
    });

    it("loads staff accounts and renders them in the fixed table body", async () => {
        const { container } = render(<StaffAccountsView />);

        expect(await screen.findByText("Front Desk Staff")).toBeTruthy();
        expect(
            container.querySelector(
                ".staff-card .staff-table-body .staff-table",
            ),
        ).toBeTruthy();
        expect(screen.getByText("Studio Staff")).toBeTruthy();
        expect(screen.getByText("admin@example.com")).toBeTruthy();
        expect(screen.getByText("Front Desk Staff")).toBeTruthy();
        expect(screen.getByText("Former Staff")).toBeTruthy();
        expect(screen.getByText("You")).toBeTruthy();
        expect(screen.getByText("Inactive")).toBeTruthy();
        expect(
            screen.getAllByRole("button", { name: "Deactivate" })[0],
        ).toHaveProperty("disabled", true);
    });

    it("deactivates an active staff member and updates the row", async () => {
        const notify = vi.fn();
        frontDeskState.current = {
            ...frontDeskState.current,
            notify,
        };
        render(<StaffAccountsView />);

        const buttons = await screen.findAllByRole("button", {
            name: "Deactivate",
        });
        fireEvent.click(buttons[1]);

        await waitFor(() => {
            expect(actionMocks.deactivateStaffAction).toHaveBeenCalledWith(
                activeStaffRecord.id,
            );
        });
        expect(actionMocks.updateStaffAction).not.toHaveBeenCalled();
        expect(notify).toHaveBeenCalledWith("Front Desk Staff deactivated");
        expect(
            screen.getAllByRole("button", { name: "Reactivate" }),
        ).toHaveLength(2);
    });

    it("reactivates an inactive staff member through the update action", async () => {
        const notify = vi.fn();
        frontDeskState.current = {
            ...frontDeskState.current,
            notify,
        };
        render(<StaffAccountsView />);

        const reactivate = await screen.findByRole("button", {
            name: "Reactivate",
        });
        fireEvent.click(reactivate);

        await waitFor(() => {
            expect(actionMocks.updateStaffAction).toHaveBeenCalledWith(
                inactiveStaffRecord.id,
                { isActive: true },
            );
        });
        expect(actionMocks.deactivateStaffAction).not.toHaveBeenCalled();
        expect(notify).toHaveBeenCalledWith("Former Staff reactivated");
    });

    it("shows an error with retry and reloads on retry", async () => {
        actionMocks.getAllStaffAction
            .mockResolvedValueOnce({
                success: false,
                code: "UNKNOWN",
                error: "Unable to load staff accounts. Please try again.",
            })
            .mockResolvedValueOnce({
                success: true,
                data: [activeStaffRecord],
            });

        render(<StaffAccountsView />);

        expect(
            await screen.findByText("Unable to load staff accounts"),
        ).toBeTruthy();
        expect(
            screen.getByText(
                "Unable to load staff accounts. Please try again.",
            ),
        ).toBeTruthy();

        fireEvent.click(screen.getByRole("button", { name: "Try again" }));

        expect(await screen.findByText("Front Desk Staff")).toBeTruthy();
        expect(actionMocks.getAllStaffAction).toHaveBeenCalledTimes(2);
    });

    it("renders the empty state inside the fixed table body", async () => {
        actionMocks.getAllStaffAction.mockResolvedValueOnce({
            success: true,
            data: [],
        });

        const { container } = render(<StaffAccountsView />);

        expect(await screen.findByText("No staff accounts yet")).toBeTruthy();
        expect(
            container.querySelector(".staff-card .staff-table-body"),
        ).toBeTruthy();
        expect(container.querySelector(".staff-skeleton")).toBeNull();
    });

    it("renders nothing for non-admin roles", () => {
        frontDeskState.current = {
            ...frontDeskState.current,
            role: "Staff",
        };

        const { container } = render(<StaffAccountsView />);

        expect(container.innerHTML).toBe("");
        expect(actionMocks.getAllStaffAction).not.toHaveBeenCalled();
    });

    it("creates a staff account and adds it to the table", async () => {
        const created = {
            ...activeStaffRecord,
            id: "550e8400-e29b-41d4-a716-446655440009",
            fullName: "New Hire",
            email: "new.hire@example.com",
        };
        actionMocks.createStaffAction.mockResolvedValue({
            success: true,
            data: created,
        });
        render(<StaffAccountsView />);
        await screen.findByText("Front Desk Staff");

        fireEvent.click(
            screen.getByRole("button", { name: "Add staff account" }),
        );
        fireEvent.change(screen.getByLabelText("Full name"), {
            target: { value: created.fullName },
        });
        fireEvent.change(screen.getByLabelText("Email"), {
            target: { value: created.email },
        });
        fireEvent.change(screen.getByLabelText("Password"), {
            target: { value: "short" },
        });
        const dialog = screen.getByRole("dialog");
        const form = dialog.querySelector("form");
        if (!form) {
            throw new Error("The staff editor has no form.");
        }

        fireEvent.submit(form);
        expect(
            await screen.findByText("Password must be at least 12 characters."),
        ).toBeTruthy();
        expect(actionMocks.createStaffAction).not.toHaveBeenCalled();

        fireEvent.change(screen.getByLabelText("Password"), {
            target: { value: "long-enough-password" },
        });
        fireEvent.submit(form);

        expect(await screen.findByText("New Hire")).toBeTruthy();
        expect(actionMocks.createStaffAction).toHaveBeenCalledWith({
            fullName: created.fullName,
            email: created.email,
            role: "staff",
            password: "long-enough-password",
        });
        expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("edits a staff account and keeps the dialog open on a conflict", async () => {
        actionMocks.updateStaffAction.mockResolvedValue({
            success: false,
            code: "CONFLICT",
            error: "A staff account with this email already exists.",
        });
        render(<StaffAccountsView />);
        await screen.findByText("Front Desk Staff");

        // Rows: the admin (you), Front Desk Staff, Former Staff.
        fireEvent.click(screen.getAllByRole("button", { name: "Edit" })[1]);
        expect(screen.queryByLabelText("Password")).toBeNull();
        fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

        expect(
            await screen.findByText(
                "A staff account with this email already exists.",
            ),
        ).toBeTruthy();
        expect(actionMocks.updateStaffAction).toHaveBeenCalledWith(
            activeStaffRecord.id,
            {
                fullName: activeStaffRecord.fullName,
                email: activeStaffRecord.email,
                role: "staff",
            },
        );
    });
});
