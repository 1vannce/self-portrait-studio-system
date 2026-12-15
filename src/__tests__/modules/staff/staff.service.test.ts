import { beforeEach, describe, expect, it, vi } from "vitest";

import { ActionError } from "@/lib/actions";
import { LastActiveAdminError } from "@/modules/staff/staff.errors";

const repoMocks = vi.hoisted(() => ({
    insertStaffRepo: vi.fn(),
    getAllStaffRepo: vi.fn(),
    getStaffByIdRepo: vi.fn(),
    getStaffByEmailRepo: vi.fn(),
    updateStaffRepo: vi.fn(),
    deactivateStaffRepo: vi.fn(),
}));

vi.mock("@/modules/staff/staff.repository", () => repoMocks);

import {
    createStaff,
    deactivateStaff,
    getStaffByEmail,
    updateStaff,
} from "@/modules/staff/staff.service";

const staffId = "550e8400-e29b-41d4-a716-446655440000";
const actorId = "550e8400-e29b-41d4-a716-446655440001";
const timestamp = new Date("2026-12-15T02:00:00Z");

const staffRow = {
    id: staffId,
    fullName: "Maria Santos",
    email: "maria@example.com",
    password: "maria-password-123",
    role: "staff" as const,
    isActive: true,
    createdAt: timestamp,
    updatedAt: timestamp,
};

describe("Staff service", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("validates create input and forwards the audit context to the repository", async () => {
        repoMocks.insertStaffRepo.mockResolvedValue(staffRow);

        const result = await createStaff(
            {
                fullName: "  Maria Santos  ",
                email: "maria@example.com",
                password: "maria-password-123",
                role: "staff",
            },
            { actorId },
        );

        expect(repoMocks.insertStaffRepo).toHaveBeenCalledWith(
            {
                fullName: "Maria Santos",
                email: "maria@example.com",
                password: "maria-password-123",
                role: "staff",
            },
            { actorId },
        );
        expect(result).toEqual(staffRow);
    });

    it("rejects invalid create input before reaching the repository", async () => {
        await expect(
            createStaff({
                fullName: "",
                email: "not-an-email",
                password: "maria-password-123",
                role: "staff",
            }),
        ).rejects.toThrow();

        expect(repoMocks.insertStaffRepo).not.toHaveBeenCalled();
    });

    it("normalizes staff email lookups", async () => {
        repoMocks.getStaffByEmailRepo.mockResolvedValue(staffRow);

        await getStaffByEmail("  maria@example.com  ");

        expect(repoMocks.getStaffByEmailRepo).toHaveBeenCalledWith(
            "maria@example.com",
        );
    });

    it("converts the last-active-admin rule into a conflict action error", async () => {
        repoMocks.updateStaffRepo.mockRejectedValue(new LastActiveAdminError());

        await expect(
            updateStaff(staffId, { isActive: false }, { actorId }),
        ).rejects.toMatchObject({
            name: ActionError.name,
            code: "CONFLICT",
            message: "At least one active admin must remain.",
        });

        expect(repoMocks.updateStaffRepo).toHaveBeenCalledWith(
            staffId,
            { isActive: false },
            { actorId },
        );
    });

    it("forwards deactivation context and maps rule errors", async () => {
        repoMocks.deactivateStaffRepo.mockResolvedValue({
            ...staffRow,
            isActive: false,
        });

        const deactivated = await deactivateStaff(staffId, { actorId });

        expect(repoMocks.deactivateStaffRepo).toHaveBeenCalledWith(staffId, {
            actorId,
        });
        expect(deactivated?.isActive).toBe(false);

        repoMocks.deactivateStaffRepo.mockRejectedValueOnce(
            new LastActiveAdminError(),
        );

        await expect(
            deactivateStaff(staffId, { actorId }),
        ).rejects.toBeInstanceOf(ActionError);
    });
});
