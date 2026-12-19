import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const actionMocks = vi.hoisted(() => ({
    getAuditLogsAction: vi.fn(),
}));

const frontDeskState = vi.hoisted(() => ({
    current: { role: "Admin", isLoading: false },
}));

vi.mock("@/components/shell/useFrontDesk", () => ({
    useFrontDesk: () => frontDeskState.current,
}));
vi.mock("@/modules/audit-log/audit-log.actions", () => actionMocks);

import AuditLogView from "@/modules/audit-log/components/AuditLogView";

const timestamp = new Date("2026-12-16T02:00:00Z");

const updateEntry = {
    id: "550e8400-e29b-41d4-a716-446655440000",
    staffId: "550e8400-e29b-41d4-a716-446655440010",
    action: "update" as const,
    tableName: "reservations",
    recordId: "550e8400-e29b-41d4-a716-446655440020",
    oldValues: { status: "in_session" },
    newValues: { status: "completed" },
    ipAddress: "192.168.1.11",
    createdAt: timestamp,
};

const failedLoginEntry = {
    id: "550e8400-e29b-41d4-a716-446655440001",
    staffId: null,
    action: "login_failed" as const,
    tableName: "staff",
    recordId: null,
    oldValues: null,
    newValues: null,
    ipAddress: "203.0.113.42",
    createdAt: timestamp,
};

function makeEntry(index: number) {
    return {
        ...updateEntry,
        id: `550e8400-e29b-41d4-a716-${String(446655440100 + index)}`,
        recordId: `550e8400-e29b-41d4-a716-${String(446655450000 + index)}`,
    };
}

describe("AuditLogView", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        frontDeskState.current = { role: "Admin", isLoading: false };
        actionMocks.getAuditLogsAction.mockResolvedValue({
            success: true,
            data: [updateEntry, failedLoginEntry],
        });
    });

    it("renders the fixed card skeleton while the action is loading", async () => {
        let resolveAction: ((value: unknown) => void) | undefined;
        actionMocks.getAuditLogsAction.mockReturnValueOnce(
            new Promise((resolve) => {
                resolveAction = resolve;
            }),
        );

        const { container } = render(<AuditLogView />);

        await waitFor(() => {
            expect(actionMocks.getAuditLogsAction).toHaveBeenCalled();
        });
        expect(
            container.querySelector(
                ".audit-log-card .audit-log-body .audit-log-skeleton",
            ),
        ).toBeTruthy();
        expect(screen.getByRole("heading", { name: "Audit log" })).toBeTruthy();
        expect(screen.getByText("Page 1")).toBeTruthy();
        expect(screen.queryByText("No audit entries yet")).toBeNull();

        resolveAction?.({ success: true, data: [failedLoginEntry] });
        expect(await screen.findByText("Failed login")).toBeTruthy();
    });

    it("renders the card skeleton while the workspace shell is loading", () => {
        frontDeskState.current = { role: "Admin", isLoading: true };

        const { container } = render(<AuditLogView />);

        expect(
            container.querySelector(".audit-log-card .audit-log-skeleton"),
        ).toBeTruthy();
        expect(actionMocks.getAuditLogsAction).not.toHaveBeenCalled();
    });

    it("loads audit entries from the action and renders them", async () => {
        render(<AuditLogView />);

        expect(await screen.findByText("reservations")).toBeTruthy();
        expect(screen.getByText("staff")).toBeTruthy();
        expect(screen.getByText("Update")).toBeTruthy();
        expect(screen.getByText("Failed login")).toBeTruthy();
        expect(screen.getByText("status: in_session → completed")).toBeTruthy();
        expect(screen.getByText("System")).toBeTruthy();
        expect(screen.getByText("IP 203.0.113.42")).toBeTruthy();
        expect(
            screen.getByText("550e8400-e29b-41d4-a716-446655440020"),
        ).toBeTruthy();
        expect(actionMocks.getAuditLogsAction).toHaveBeenCalledWith({
            limit: 10,
            offset: 0,
        });
        expect(
            screen.getByRole("button", { name: "Previous" }),
        ).toHaveProperty("disabled", true);
        expect(screen.getByRole("button", { name: "Next" })).toHaveProperty(
            "disabled",
            true,
        );
    });

    it("pages through audit entries by offset", async () => {
        actionMocks.getAuditLogsAction
            .mockResolvedValueOnce({
                success: true,
                data: Array.from({ length: 10 }, (_, index) =>
                    makeEntry(index),
                ),
            })
            .mockResolvedValueOnce({
                success: true,
                data: [failedLoginEntry],
            });

        render(<AuditLogView />);

        const nextButton = await screen.findByRole("button", { name: "Next" });
        await waitFor(() => {
            expect(nextButton).toHaveProperty("disabled", false);
        });

        fireEvent.click(nextButton);

        expect(await screen.findByText("Failed login")).toBeTruthy();
        expect(screen.getByText("Page 2")).toBeTruthy();
        expect(actionMocks.getAuditLogsAction).toHaveBeenLastCalledWith({
            limit: 10,
            offset: 10,
        });
        expect(
            screen.getByRole("button", { name: "Previous" }),
        ).toHaveProperty("disabled", false);
    });

    it("renders an error with retry and reloads on retry", async () => {
        actionMocks.getAuditLogsAction
            .mockResolvedValueOnce({
                success: false,
                code: "UNKNOWN",
                error: "Unable to load audit logs. Please try again.",
            })
            .mockResolvedValueOnce({
                success: true,
                data: [failedLoginEntry],
            });

        render(<AuditLogView />);

        expect(
            await screen.findByText("Unable to load audit log"),
        ).toBeTruthy();
        expect(
            screen.getByText("Unable to load audit logs. Please try again."),
        ).toBeTruthy();

        fireEvent.click(screen.getByRole("button", { name: "Try again" }));

        expect(await screen.findByText("Failed login")).toBeTruthy();
        expect(actionMocks.getAuditLogsAction).toHaveBeenCalledTimes(2);
    });

    it("shows a fallback error when the action throws", async () => {
        actionMocks.getAuditLogsAction.mockRejectedValueOnce(
            new Error("network down"),
        );

        render(<AuditLogView />);

        expect(
            await screen.findByText("Unable to load audit logs. Please try again."),
        ).toBeTruthy();
    });
});
