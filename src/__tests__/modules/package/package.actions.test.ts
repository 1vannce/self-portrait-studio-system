import { beforeEach, describe, expect, it, vi } from "vitest";

import { ActionError } from "@/lib/actions";

const authMocks = vi.hoisted(() => ({
    requireAdmin: vi.fn(),
}));

const serviceMocks = vi.hoisted(() => ({
    createPackage: vi.fn(),
    getAllPackages: vi.fn(),
    getActivePackages: vi.fn(),
    getPackageById: vi.fn(),
    updatePackage: vi.fn(),
    updatePackageOvertimeRule: vi.fn(),
    deactivatePackage: vi.fn(),
}));

const revalidatePathMock = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth", () => authMocks);
vi.mock("@/modules/package/package.service", () => serviceMocks);
vi.mock("next/cache", () => ({ revalidatePath: revalidatePathMock }));

import {
    createPackageAction,
    deactivatePackageAction,
    getActivePackagesAction,
    getAllPackagesAction,
    getPackageByIdAction,
    updatePackageAction,
    updatePackageOvertimeAction,
} from "@/modules/package/package.actions";

const packageId = "550e8400-e29b-41d4-a716-446655440000";
const actorId = "550e8400-e29b-41d4-a716-446655440001";
const timestamp = new Date("2026-12-16T02:00:00Z");

const actor = {
    id: actorId,
    fullName: "Ava Reyes",
    email: "ava.reyes@ohmediastudio.ph",
    role: "admin" as const,
    isActive: true,
    createdAt: timestamp,
    updatedAt: timestamp,
};

const packageRow = {
    id: packageId,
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

const fixedInput = {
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
};

describe("Package actions", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        authMocks.requireAdmin.mockResolvedValue(actor);
        serviceMocks.createPackage.mockResolvedValue(packageRow);
        serviceMocks.getAllPackages.mockResolvedValue([packageRow]);
        serviceMocks.getActivePackages.mockResolvedValue([packageRow]);
        serviceMocks.getPackageById.mockResolvedValue(packageRow);
        serviceMocks.updatePackage.mockResolvedValue(packageRow);
        serviceMocks.updatePackageOvertimeRule.mockResolvedValue([packageRow]);
        serviceMocks.deactivatePackage.mockResolvedValue(packageRow);
    });

    it("denies package reads and writes when admin authorization fails", async () => {
        authMocks.requireAdmin.mockRejectedValue(
            new ActionError("FORBIDDEN", "Admin access is required."),
        );

        const createResult = await createPackageAction(fixedInput);
        const listResult = await getAllPackagesAction();
        const activeResult = await getActivePackagesAction();

        expect(createResult).toEqual({
            success: false,
            code: "FORBIDDEN",
            error: "Admin access is required.",
        });
        expect(listResult).toMatchObject({
            success: false,
            code: "FORBIDDEN",
        });
        expect(activeResult).toMatchObject({
            success: false,
            code: "FORBIDDEN",
        });
        expect(serviceMocks.createPackage).not.toHaveBeenCalled();
        expect(serviceMocks.getAllPackages).not.toHaveBeenCalled();
        expect(serviceMocks.getActivePackages).not.toHaveBeenCalled();
    });

    it("creates a package with a server-resolved actor id", async () => {
        const result = await createPackageAction({
            ...fixedInput,
            name: "  Solo/Duo  ",
            price: 500,
            overtimeRate: "150.00",
        });

        expect(result).toEqual({ success: true, data: packageRow });
        expect(serviceMocks.createPackage).toHaveBeenCalledWith(
            {
                ...fixedInput,
                name: "Solo/Duo",
                price: "500.00",
            },
            { actorId },
        );
        expect(revalidatePathMock).toHaveBeenCalledWith("/packages");
    });

    it("returns validation errors without calling the service", async () => {
        const result = await createPackageAction({
            ...fixedInput,
            isQuoteOnly: true,
            price: "500.00",
        });

        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.code).toBe("VALIDATION_ERROR");
        }
        expect(serviceMocks.createPackage).not.toHaveBeenCalled();
    });

    it("validates route ids, updates packages, and reports missing records", async () => {
        const invalidId = await getPackageByIdAction("not-a-uuid");
        expect(invalidId).toMatchObject({
            success: false,
            code: "VALIDATION_ERROR",
        });

        const updateResult = await updatePackageAction(packageId, {
            name: "  Updated Package  ",
        });
        expect(updateResult).toEqual({ success: true, data: packageRow });
        expect(serviceMocks.updatePackage).toHaveBeenCalledWith(
            packageId,
            { name: "Updated Package" },
            { actorId },
        );
        expect(revalidatePathMock).toHaveBeenCalledWith("/packages");

        serviceMocks.getPackageById.mockResolvedValueOnce(null);
        const missing = await getPackageByIdAction(packageId);
        expect(missing).toEqual({
            success: false,
            code: "NOT_FOUND",
            error: "Package not found.",
        });

        serviceMocks.updatePackage.mockResolvedValueOnce(null);
        const missingUpdate = await updatePackageAction(packageId, {
            name: "Updated Package",
        });
        expect(missingUpdate).toMatchObject({
            success: false,
            code: "NOT_FOUND",
        });
    });

    it("updates the overtime rule across packages with the server-resolved actor", async () => {
        const result = await updatePackageOvertimeAction({
            overtimeIntervalMin: 30,
            overtimeRate: 175.5,
        });

        expect(result).toEqual({ success: true, data: [packageRow] });
        expect(serviceMocks.updatePackageOvertimeRule).toHaveBeenCalledWith(
            {
                overtimeIntervalMin: 30,
                overtimeRate: "175.50",
            },
            { actorId },
        );
        expect(revalidatePathMock).toHaveBeenCalledWith("/packages");
    });

    it("rejects an invalid overtime rule before calling the service", async () => {
        const result = await updatePackageOvertimeAction({
            overtimeIntervalMin: 0,
            overtimeRate: "invalid",
        });

        expect(result).toMatchObject({
            success: false,
            code: "VALIDATION_ERROR",
        });
        expect(
            serviceMocks.updatePackageOvertimeRule,
        ).not.toHaveBeenCalled();
    });

    it("deactivates a package with the server-resolved actor", async () => {
        const result = await deactivatePackageAction(packageId);

        expect(result).toEqual({ success: true, data: packageRow });
        expect(serviceMocks.deactivatePackage).toHaveBeenCalledWith(packageId, {
            actorId,
        });
        expect(revalidatePathMock).toHaveBeenCalledWith("/packages");

        serviceMocks.deactivatePackage.mockResolvedValueOnce(null);
        const missing = await deactivatePackageAction(packageId);
        expect(missing).toEqual({
            success: false,
            code: "NOT_FOUND",
            error: "Package not found.",
        });
    });
});
