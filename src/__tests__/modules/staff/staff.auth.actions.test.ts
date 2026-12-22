import { beforeEach, describe, expect, it, vi } from "vitest";

const supabaseMocks = vi.hoisted(() => ({
    signInWithPassword: vi.fn(),
    signOut: vi.fn(),
    getClaims: vi.fn(),
}));

const serviceMocks = vi.hoisted(() => ({
    getStaffByEmail: vi.fn(),
    getStaffByAuthUserId: vi.fn(),
}));

const auditMocks = vi.hoisted(() => ({
    insertAuditLogRepo: vi.fn(),
}));

vi.mock("@/lib/server", () => ({
    createClient: vi.fn(async () => ({
        auth: {
            signInWithPassword: supabaseMocks.signInWithPassword,
            signOut: supabaseMocks.signOut,
            getClaims: supabaseMocks.getClaims,
        },
    })),
}));

vi.mock("@/modules/staff/staff.service", () => serviceMocks);
vi.mock("@/modules/audit-log/audit-log.repository", () => auditMocks);
vi.mock("next/headers", () => ({
    headers: vi.fn(async () => new Headers({ "x-real-ip": "203.0.113.42" })),
}));

import {
    signInStaffAction,
    signOutStaffAction,
} from "@/modules/staff/staff.auth.actions";

const staffId = "550e8400-e29b-41d4-a716-446655440000";
const authUserId = "550e8400-e29b-41d4-a716-446655440002";
const timestamp = new Date("2026-12-15T02:00:00Z");

const staffMember = {
    id: staffId,
    fullName: "Ava Reyes",
    email: "ava.reyes@ohmediastudio.ph",
    role: "admin" as const,
    isActive: true,
    createdAt: timestamp,
    updatedAt: timestamp,
};

describe("Staff login action", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        supabaseMocks.signInWithPassword.mockResolvedValue({
            data: { user: { id: authUserId, email: staffMember.email } },
            error: null,
        });
        supabaseMocks.signOut.mockResolvedValue({ error: null });
        serviceMocks.getStaffByEmail.mockResolvedValue(staffMember);
        serviceMocks.getStaffByAuthUserId.mockResolvedValue(staffMember);
        auditMocks.insertAuditLogRepo.mockResolvedValue({});
    });

    it("signs in an active linked staff member and records the login", async () => {
        const result = await signInStaffAction({
            email: staffMember.email,
            password: "maria-password-123",
        });

        expect(result).toEqual({ success: true, data: staffMember });
        expect(serviceMocks.getStaffByAuthUserId).toHaveBeenCalledWith(
            authUserId,
        );
        expect(auditMocks.insertAuditLogRepo).toHaveBeenCalledWith(
            expect.objectContaining({
                action: "login",
                staffId,
                recordId: staffId,
                ipAddress: "203.0.113.42",
            }),
        );
    });

    it("signs out and rejects an authenticated user without an active staff link", async () => {
        serviceMocks.getStaffByAuthUserId.mockResolvedValue({
            ...staffMember,
            isActive: false,
        });

        const result = await signInStaffAction({
            email: staffMember.email,
            password: "maria-password-123",
        });

        expect(result).toEqual({
            success: false,
            code: "UNAUTHORIZED",
            error: "Invalid email or password.",
        });
        expect(supabaseMocks.signOut).toHaveBeenCalled();
        expect(auditMocks.insertAuditLogRepo).toHaveBeenCalledWith(
            expect.objectContaining({
                action: "login_failed",
                staffId,
            }),
        );
    });

    it("returns a generic error and records failed logins", async () => {
        supabaseMocks.signInWithPassword.mockResolvedValue({
            data: { user: null },
            error: { message: "Invalid login credentials" },
        });

        const result = await signInStaffAction({
            email: staffMember.email,
            password: "wrong-password",
        });

        expect(result).toEqual({
            success: false,
            code: "UNAUTHORIZED",
            error: "Invalid email or password.",
        });
        expect(serviceMocks.getStaffByAuthUserId).not.toHaveBeenCalled();
        expect(auditMocks.insertAuditLogRepo).toHaveBeenCalledWith(
            expect.objectContaining({
                action: "login_failed",
                staffId,
            }),
        );
    });
});

describe("Staff sign-out action", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        supabaseMocks.getClaims.mockResolvedValue({
            data: { claims: { sub: authUserId } },
            error: null,
        });
        supabaseMocks.signOut.mockResolvedValue({ error: null });
        serviceMocks.getStaffByAuthUserId.mockResolvedValue(staffMember);
        auditMocks.insertAuditLogRepo.mockResolvedValue({});
    });

    it("records who signed out", async () => {
        await expect(signOutStaffAction()).resolves.toEqual({
            success: true,
            data: null,
        });
        expect(auditMocks.insertAuditLogRepo).toHaveBeenCalledWith(
            expect.objectContaining({ action: "logout", staffId }),
        );
    });

    it("records nothing when signing out fails", async () => {
        supabaseMocks.signOut.mockResolvedValue({
            error: { message: "network" },
        });

        await expect(signOutStaffAction()).resolves.toMatchObject({
            success: false,
        });
        expect(auditMocks.insertAuditLogRepo).not.toHaveBeenCalled();
    });

    it("still signs out when nobody is signed in", async () => {
        supabaseMocks.getClaims.mockResolvedValue({ data: null, error: null });

        await expect(signOutStaffAction()).resolves.toMatchObject({
            success: true,
        });
        expect(auditMocks.insertAuditLogRepo).not.toHaveBeenCalled();
    });
});
