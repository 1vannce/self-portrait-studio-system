import { beforeEach, describe, expect, it, vi } from "vitest";

import { ActionError } from "@/lib/actions";

const authMocks = vi.hoisted(() => ({
    getClaims: vi.fn(),
}));

const staffMocks = vi.hoisted(() => ({
    getStaffByAuthUserId: vi.fn(),
}));

vi.mock("@/lib/server", () => ({
    createClient: vi.fn(async () => ({
        auth: {
            getClaims: authMocks.getClaims,
        },
    })),
}));

vi.mock("@/modules/staff/staff.service", () => staffMocks);

import { requireActiveStaff, requireAdmin } from "@/lib/auth";

const staffId = "550e8400-e29b-41d4-a716-446655440000";
const authUserId = "550e8400-e29b-41d4-a716-446655440002";
const timestamp = new Date("2026-12-15T02:00:00Z");

const activeStaff = {
    id: staffId,
    fullName: "Ava Reyes",
    email: "ava.reyes@ohmediastudio.ph",
    role: "admin" as const,
    isActive: true,
    createdAt: timestamp,
    updatedAt: timestamp,
};

describe("Staff authorization", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("resolves active staff by the Supabase Auth user id claim", async () => {
        authMocks.getClaims.mockResolvedValue({
            data: { claims: { sub: authUserId, email: "changed@example.com" } },
            error: null,
        });
        staffMocks.getStaffByAuthUserId.mockResolvedValue(activeStaff);

        await expect(requireActiveStaff()).resolves.toEqual(activeStaff);
        expect(staffMocks.getStaffByAuthUserId).toHaveBeenCalledWith(authUserId);
    });

    it("rejects missing claims and inactive staff", async () => {
        authMocks.getClaims.mockResolvedValue({
            data: { claims: null },
            error: null,
        });
        await expect(requireActiveStaff()).rejects.toBeInstanceOf(ActionError);

        authMocks.getClaims.mockResolvedValue({
            data: { claims: { sub: authUserId } },
            error: null,
        });
        staffMocks.getStaffByAuthUserId.mockResolvedValue({
            ...activeStaff,
            isActive: false,
        });
        await expect(requireActiveStaff()).rejects.toMatchObject({
            code: "UNAUTHORIZED",
        });
    });

    it("requires the admin role from the staff record", async () => {
        authMocks.getClaims.mockResolvedValue({
            data: { claims: { sub: authUserId } },
            error: null,
        });
        staffMocks.getStaffByAuthUserId.mockResolvedValue({
            ...activeStaff,
            role: "staff",
        });

        await expect(requireAdmin()).rejects.toMatchObject({
            code: "FORBIDDEN",
        });
    });
});
