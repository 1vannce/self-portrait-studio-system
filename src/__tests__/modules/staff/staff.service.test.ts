import { beforeEach, describe, expect, it, vi } from "vitest";

import { ActionError } from "@/lib/actions";
import { LastActiveAdminError } from "@/modules/staff/staff.errors";

const authMocks = vi.hoisted(() => {
    class StaffAuthConflictError extends Error {
        constructor() {
            super("A staff account with this email already exists.");
            this.name = "StaffAuthConflictError";
        }
    }

    return {
        createStaffAuthUser: vi.fn(),
        updateStaffAuthEmail: vi.fn(),
        deleteStaffAuthUser: vi.fn(),
        setStaffAuthAccess: vi.fn(),
        StaffAuthConflictError,
    };
});

const repoMocks = vi.hoisted(() => ({
    insertStaffRepo: vi.fn(),
    getAllStaffRepo: vi.fn(),
    getStaffByIdRepo: vi.fn(),
    getStaffByEmailRepo: vi.fn(),
    getStaffByAuthUserIdRepo: vi.fn(),
    updateStaffRepo: vi.fn(),
    deactivateStaffRepo: vi.fn(),
}));

vi.mock("@/modules/staff/staff.repository", () => repoMocks);
vi.mock("@/lib/supabase-admin", () => authMocks);

import {
    createStaff,
    deactivateStaff,
    getStaffByAuthUserId,
    getStaffByEmail,
    updateStaff,
} from "@/modules/staff/staff.service";

const staffId = "550e8400-e29b-41d4-a716-446655440000";
const authUserId = "550e8400-e29b-41d4-a716-446655440002";
const actorId = "550e8400-e29b-41d4-a716-446655440001";
const timestamp = new Date("2026-12-15T02:00:00Z");

const staffRow = {
    id: staffId,
    fullName: "Maria Santos",
    email: "maria@example.com",
    role: "staff" as const,
    isActive: true,
    createdAt: timestamp,
    updatedAt: timestamp,
};

const staffRecord = {
    ...staffRow,
    authUserId,
};

describe("Staff service", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        authMocks.createStaffAuthUser.mockResolvedValue({
            id: authUserId,
            email: "maria@example.com",
        });
        authMocks.updateStaffAuthEmail.mockResolvedValue(undefined);
        authMocks.deleteStaffAuthUser.mockResolvedValue(undefined);
        authMocks.setStaffAuthAccess.mockResolvedValue(undefined);
    });

    it("creates the sign-in account and forwards staff data without the password", async () => {
        repoMocks.insertStaffRepo.mockResolvedValue(staffRecord);

        const result = await createStaff(
            {
                fullName: "  Maria Santos  ",
                email: "maria@example.com",
                password: "maria-password-123",
                role: "staff",
            },
            { actorId },
        );

        expect(authMocks.createStaffAuthUser).toHaveBeenCalledWith({
            email: "maria@example.com",
            password: "maria-password-123",
        });
        expect(repoMocks.insertStaffRepo).toHaveBeenCalledWith(
            {
                fullName: "Maria Santos",
                email: "maria@example.com",
                role: "staff",
                authUserId,
            },
            { actorId },
        );
        expect(result).toEqual(staffRow);
        expect(result).not.toHaveProperty("password");
        expect(result).not.toHaveProperty("authUserId");
    });

    it("removes the created sign-in account when saving the staff record fails", async () => {
        authMocks.deleteStaffAuthUser.mockResolvedValue(undefined);
        repoMocks.insertStaffRepo.mockRejectedValue(new Error("database down"));

        await expect(
            createStaff({
                fullName: "Maria Santos",
                email: "maria@example.com",
                password: "maria-password-123",
                role: "staff",
            }),
        ).rejects.toThrow("database down");

        expect(authMocks.deleteStaffAuthUser).toHaveBeenCalledWith(authUserId);
    });

    it("maps a duplicate sign-in email to a conflict before saving staff", async () => {
        authMocks.createStaffAuthUser.mockRejectedValue(
            new authMocks.StaffAuthConflictError(),
        );

        await expect(
            createStaff({
                fullName: "Maria Santos",
                email: "maria@example.com",
                password: "maria-password-123",
                role: "staff",
            }),
        ).rejects.toMatchObject({
            name: ActionError.name,
            code: "CONFLICT",
        });

        expect(repoMocks.insertStaffRepo).not.toHaveBeenCalled();
    });

    it("rejects invalid create input before creating sign-in or staff records", async () => {
        await expect(
            createStaff({
                fullName: "",
                email: "not-an-email",
                password: "maria-password-123",
                role: "staff",
            }),
        ).rejects.toThrow();

        expect(authMocks.createStaffAuthUser).not.toHaveBeenCalled();
        expect(repoMocks.insertStaffRepo).not.toHaveBeenCalled();
    });

    it("normalizes staff email lookups", async () => {
        repoMocks.getStaffByEmailRepo.mockResolvedValue(staffRecord);

        await getStaffByEmail("  maria@example.com  ");

        expect(repoMocks.getStaffByEmailRepo).toHaveBeenCalledWith(
            "maria@example.com",
        );
    });

    it("looks up staff by Supabase Auth user id", async () => {
        repoMocks.getStaffByAuthUserIdRepo.mockResolvedValue(staffRecord);

        const result = await getStaffByAuthUserId(authUserId);

        expect(repoMocks.getStaffByAuthUserIdRepo).toHaveBeenCalledWith(
            authUserId,
        );
        expect(result).toEqual(staffRow);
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
        expect(authMocks.setStaffAuthAccess).not.toHaveBeenCalled();
    });

    it("syncs email and active access changes to Supabase Auth", async () => {
        const updatedRecord = {
            ...staffRecord,
            email: "new.maria@example.com",
            isActive: false,
        };
        repoMocks.getStaffByIdRepo.mockResolvedValue(staffRecord);
        repoMocks.updateStaffRepo.mockResolvedValue(updatedRecord);

        const result = await updateStaff(
            staffId,
            { email: "new.maria@example.com", isActive: false },
            { actorId },
        );

        expect(authMocks.updateStaffAuthEmail).toHaveBeenCalledWith(
            authUserId,
            "new.maria@example.com",
        );
        expect(authMocks.setStaffAuthAccess).toHaveBeenCalledWith(
            authUserId,
            false,
        );
        expect(result).toEqual({
            ...staffRow,
            email: "new.maria@example.com",
            isActive: false,
        });
    });

    it("does not update the sign-in email when it is unchanged", async () => {
        repoMocks.getStaffByIdRepo.mockResolvedValue(staffRecord);
        repoMocks.updateStaffRepo.mockResolvedValue({
            ...staffRecord,
            email: "MARIA@example.com",
        });

        await updateStaff(
            staffId,
            { email: "MARIA@example.com" },
            { actorId },
        );

        expect(authMocks.updateStaffAuthEmail).not.toHaveBeenCalled();
    });

    it("forwards deactivation context, revokes sign-in access, and maps rule errors", async () => {
        repoMocks.deactivateStaffRepo.mockResolvedValue({
            ...staffRecord,
            isActive: false,
        });

        const deactivated = await deactivateStaff(staffId, { actorId });

        expect(repoMocks.deactivateStaffRepo).toHaveBeenCalledWith(staffId, {
            actorId,
        });
        expect(authMocks.setStaffAuthAccess).toHaveBeenCalledWith(
            authUserId,
            false,
        );
        expect(deactivated?.isActive).toBe(false);

        repoMocks.deactivateStaffRepo.mockRejectedValueOnce(
            new LastActiveAdminError(),
        );

        await expect(
            deactivateStaff(staffId, { actorId }),
        ).rejects.toBeInstanceOf(ActionError);
    });

    describe("changing the email", () => {
        const renamed = { ...staffRecord, email: "maria.new@example.com" };

        it("moves the sign-in account before saving the staff record", async () => {
            const order: string[] = [];
            repoMocks.getStaffByIdRepo.mockResolvedValue(staffRecord);
            authMocks.updateStaffAuthEmail.mockImplementation(async () => {
                order.push("auth");
            });
            repoMocks.updateStaffRepo.mockImplementation(async () => {
                order.push("record");
                return renamed;
            });

            await updateStaff(staffId, { email: renamed.email }, { actorId });

            expect(authMocks.updateStaffAuthEmail).toHaveBeenCalledWith(
                authUserId,
                renamed.email,
            );
            expect(order).toEqual(["auth", "record"]);
        });

        it("leaves the sign-in account alone when the email is unchanged", async () => {
            repoMocks.getStaffByIdRepo.mockResolvedValue(staffRecord);
            repoMocks.updateStaffRepo.mockResolvedValue(staffRecord);

            await updateStaff(staffId, { email: staffRecord.email });

            expect(authMocks.updateStaffAuthEmail).not.toHaveBeenCalled();
        });

        it("does not save the staff record when the email is taken", async () => {
            repoMocks.getStaffByIdRepo.mockResolvedValue(staffRecord);
            authMocks.updateStaffAuthEmail.mockRejectedValue(
                new authMocks.StaffAuthConflictError(),
            );

            await expect(
                updateStaff(staffId, { email: renamed.email }),
            ).rejects.toMatchObject({ code: "CONFLICT" });
            expect(repoMocks.updateStaffRepo).not.toHaveBeenCalled();
        });

        it("puts the old sign-in email back when saving fails", async () => {
            repoMocks.getStaffByIdRepo.mockResolvedValue(staffRecord);
            repoMocks.updateStaffRepo.mockRejectedValue(
                new Error("database down"),
            );

            await expect(
                updateStaff(staffId, { email: renamed.email }),
            ).rejects.toThrow("database down");
            expect(authMocks.updateStaffAuthEmail).toHaveBeenLastCalledWith(
                authUserId,
                staffRecord.email,
            );
        });
    });
});
