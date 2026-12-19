import { beforeEach, describe, expect, it, vi } from "vitest";

import { ActionError } from "@/lib/actions";

const repoMocks = vi.hoisted(() => ({
    insertPackageRepo: vi.fn(),
    getAllPackagesRepo: vi.fn(),
    getActivePackagesRepo: vi.fn(),
    getPackageByIdRepo: vi.fn(),
    updatePackageRepo: vi.fn(),
    updatePackageOvertimeRuleRepo: vi.fn(),
    deactivatePackageRepo: vi.fn(),
}));

vi.mock("@/modules/package/package.repository", () => repoMocks);

import {
    createPackage,
    deactivatePackage,
    getActivePackages,
    getAllPackages,
    getPackageById,
    updatePackage,
    updatePackageOvertimeRule,
} from "@/modules/package/package.service";

const packageId = "550e8400-e29b-41d4-a716-446655440000";
const actorId = "550e8400-e29b-41d4-a716-446655440001";
const timestamp = new Date("2026-12-16T02:00:00Z");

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

const quoteOnlyRow = {
    ...packageRow,
    name: "Custom Package",
    isQuoteOnly: true,
    price: null,
    sessionMin: null,
};

describe("Package service", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("validates and normalizes fixed package money before creating", async () => {
        repoMocks.insertPackageRepo.mockResolvedValue(packageRow);

        const result = await createPackage(
            {
                name: "  Solo/Duo  ",
                inclusions: "  2 prints, 5 soft copies  ",
                isQuoteOnly: false,
                price: 500,
                maxPax: 8,
                includedPax: 1,
                sessionMin: 15,
                selectionMin: 10,
                overtimeIntervalMin: 15,
                overtimeRate: 150.5,
            },
            { actorId },
        );

        expect(repoMocks.insertPackageRepo).toHaveBeenCalledWith(
            {
                name: "Solo/Duo",
                inclusions: "2 prints, 5 soft copies",
                isQuoteOnly: false,
                price: "500.00",
                maxPax: 8,
                includedPax: 1,
                sessionMin: 15,
                selectionMin: 10,
                overtimeIntervalMin: 15,
                overtimeRate: "150.50",
                isActive: true,
            },
            { actorId },
        );
        expect(result).toEqual(packageRow);
    });

    it("creates a quote-only package with null price and duration", async () => {
        repoMocks.insertPackageRepo.mockResolvedValue(quoteOnlyRow);

        const result = await createPackage(
            {
                name: "Custom Package",
                inclusions: "Quote-only session",
                isQuoteOnly: true,
                maxPax: 8,
                includedPax: 1,
                selectionMin: 30,
                overtimeIntervalMin: 15,
                overtimeRate: "150.00",
            },
            { actorId },
        );

        expect(repoMocks.insertPackageRepo).toHaveBeenCalledWith(
            {
                name: "Custom Package",
                inclusions: "Quote-only session",
                isQuoteOnly: true,
                price: null,
                maxPax: 8,
                includedPax: 1,
                sessionMin: null,
                selectionMin: 30,
                overtimeIntervalMin: 15,
                overtimeRate: "150.00",
                isActive: true,
            },
            { actorId },
        );
        expect(result).toEqual(quoteOnlyRow);
    });

    it("rejects invalid fixed and quote-only package terms before calling the repository", async () => {
        await expect(
            createPackage({
                name: "Solo/Duo",
                inclusions: "2 prints",
                isQuoteOnly: false,
                maxPax: 8,
                includedPax: 1,
                selectionMin: 10,
                overtimeIntervalMin: 15,
                overtimeRate: "150.00",
            }),
        ).rejects.toThrow();

        await expect(
            createPackage({
                name: "Custom Package",
                inclusions: "Quote-only session",
                isQuoteOnly: true,
                price: "500.00",
                maxPax: 8,
                includedPax: 1,
                selectionMin: 30,
                overtimeIntervalMin: 15,
                overtimeRate: "150.00",
            }),
        ).rejects.toThrow();

        await expect(
            createPackage({
                name: "Solo/Duo",
                inclusions: "2 prints",
                isQuoteOnly: false,
                price: 500.999,
                maxPax: 8,
                includedPax: 1,
                sessionMin: 15,
                selectionMin: 10,
                overtimeIntervalMin: 15,
                overtimeRate: "150.00",
            }),
        ).rejects.toThrow();

        expect(repoMocks.insertPackageRepo).not.toHaveBeenCalled();
    });

    it("maps a database check violation to a validation error", async () => {
        repoMocks.insertPackageRepo.mockRejectedValue({ code: "23514" });

        await expect(
            createPackage({
                name: "Solo/Duo",
                inclusions: "2 prints",
                isQuoteOnly: false,
                price: "500.00",
                maxPax: 8,
                includedPax: 1,
                sessionMin: 15,
                selectionMin: 10,
                overtimeIntervalMin: 15,
                overtimeRate: "150.00",
            }),
        ).rejects.toMatchObject({
            name: ActionError.name,
            code: "VALIDATION_ERROR",
        });
    });

    it("lists all packages and active packages", async () => {
        repoMocks.getAllPackagesRepo.mockResolvedValue([packageRow]);
        repoMocks.getActivePackagesRepo.mockResolvedValue([quoteOnlyRow]);

        const all = await getAllPackages();
        const active = await getActivePackages();

        expect(all).toEqual([packageRow]);
        expect(active).toEqual([quoteOnlyRow]);
        expect(repoMocks.getAllPackagesRepo).toHaveBeenCalledWith();
        expect(repoMocks.getActivePackagesRepo).toHaveBeenCalledWith();
    });

    it("returns null when a package is not found", async () => {
        repoMocks.getPackageByIdRepo.mockResolvedValue(null);

        const result = await getPackageById(packageId);

        expect(result).toBeNull();
    });

    it("validates the final package state before forwarding an update", async () => {
        const updated = { ...packageRow, name: "Updated Package" };
        repoMocks.getPackageByIdRepo.mockResolvedValue(packageRow);
        repoMocks.updatePackageRepo.mockResolvedValue(updated);

        const result = await updatePackage(
            packageId,
            { name: "  Updated Package  ", price: 650 },
            { actorId },
        );

        expect(repoMocks.updatePackageRepo).toHaveBeenCalledWith(
            packageId,
            { name: "Updated Package", price: "650.00" },
            { actorId },
        );
        expect(result).toEqual(updated);
    });

    it("rejects switching a quote-only package to fixed price without terms", async () => {
        repoMocks.getPackageByIdRepo.mockResolvedValue(quoteOnlyRow);

        await expect(
            updatePackage(packageId, { isQuoteOnly: false }, { actorId }),
        ).rejects.toThrow();

        expect(repoMocks.updatePackageRepo).not.toHaveBeenCalled();
    });

    it("returns null without updating a missing package", async () => {
        repoMocks.getPackageByIdRepo.mockResolvedValue(null);

        const result = await updatePackage(
            packageId,
            { name: "Updated Package" },
            { actorId },
        );

        expect(result).toBeNull();
        expect(repoMocks.updatePackageRepo).not.toHaveBeenCalled();
    });

    it("validates and normalizes the global overtime rule before updating", async () => {
        const updated = {
            ...packageRow,
            overtimeIntervalMin: 30,
            overtimeRate: "175.50",
        };
        repoMocks.updatePackageOvertimeRuleRepo.mockResolvedValue([updated]);

        const result = await updatePackageOvertimeRule(
            { overtimeIntervalMin: 30, overtimeRate: 175.5 },
            { actorId },
        );

        expect(repoMocks.updatePackageOvertimeRuleRepo).toHaveBeenCalledWith(
            { overtimeIntervalMin: 30, overtimeRate: "175.50" },
            { actorId },
        );
        expect(result).toEqual([updated]);
    });

    it("rejects an invalid overtime rule before calling the repository", async () => {
        await expect(
            updatePackageOvertimeRule(
                { overtimeIntervalMin: 1, overtimeRate: "-1" },
                { actorId },
            ),
        ).rejects.toThrow();

        expect(
            repoMocks.updatePackageOvertimeRuleRepo,
        ).not.toHaveBeenCalled();
    });

    it("deactivates a package and returns null when missing", async () => {
        const deactivated = { ...packageRow, isActive: false };
        repoMocks.deactivatePackageRepo.mockResolvedValue(deactivated);

        const result = await deactivatePackage(packageId, { actorId });

        expect(repoMocks.deactivatePackageRepo).toHaveBeenCalledWith(
            packageId,
            { actorId },
        );
        expect(result).toEqual(deactivated);

        repoMocks.deactivatePackageRepo.mockResolvedValueOnce(null);
        const missing = await deactivatePackage(packageId, { actorId });
        expect(missing).toBeNull();
    });
});
