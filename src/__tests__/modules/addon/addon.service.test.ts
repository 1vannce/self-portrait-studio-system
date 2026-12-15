import { beforeEach, describe, expect, it, vi } from "vitest";

const repoMocks = vi.hoisted(() => ({
    insertAddonRepo: vi.fn(),
    getAllAddonsRepo: vi.fn(),
    getActiveAddonsRepo: vi.fn(),
    getAddonByIdRepo: vi.fn(),
    updateAddonRepo: vi.fn(),
    deactivateAddonRepo: vi.fn(),
}));

vi.mock("@/modules/addon/addon.repository", () => repoMocks);

import {
    createAddon,
    deactivateAddon,
    getActiveAddons,
    getAllAddons,
    getAddonById,
    updateAddon,
} from "@/modules/addon/addon.service";

const addonId = "550e8400-e29b-41d4-a716-446655440000";
const actorId = "550e8400-e29b-41d4-a716-446655440001";
const timestamp = new Date("2026-12-16T02:00:00Z");

const addonRow = {
    id: addonId,
    name: "Extra print",
    description: "One additional 4R print.",
    price: "50.00",
    unit: "piece",
    allowsQuantity: true,
    isActive: true,
    createdAt: timestamp,
    updatedAt: timestamp,
};

describe("Addon service", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("validates and normalizes addon input before creating", async () => {
        repoMocks.insertAddonRepo.mockResolvedValue(addonRow);

        const result = await createAddon(
            {
                name: "  Extra print  ",
                description: "  One additional 4R print.  ",
                price: 50,
                unit: "  piece  ",
                allowsQuantity: true,
            },
            { actorId },
        );

        expect(repoMocks.insertAddonRepo).toHaveBeenCalledWith(
            {
                name: "Extra print",
                description: "One additional 4R print.",
                price: "50.00",
                unit: "piece",
                allowsQuantity: true,
                isActive: true,
            },
            { actorId },
        );
        expect(result).toEqual(addonRow);
    });

    it("rejects invalid addon input before calling the repository", async () => {
        await expect(
            createAddon({
                name: "Extra print",
                description: "",
                price: 50.999,
                unit: "piece",
                allowsQuantity: true,
            }),
        ).rejects.toThrow();

        expect(repoMocks.insertAddonRepo).not.toHaveBeenCalled();
    });

    it("lists all and active addons with optional pagination", async () => {
        repoMocks.getAllAddonsRepo.mockResolvedValue([addonRow]);
        repoMocks.getActiveAddonsRepo.mockResolvedValue([addonRow]);

        const all = await getAllAddons();
        const paged = await getAllAddons(10, 5);
        const active = await getActiveAddons();

        expect(all).toEqual([addonRow]);
        expect(paged).toEqual([addonRow]);
        expect(active).toEqual([addonRow]);
        expect(repoMocks.getAllAddonsRepo).toHaveBeenNthCalledWith(1);
        expect(repoMocks.getAllAddonsRepo).toHaveBeenNthCalledWith(2, 10, 5);
        expect(repoMocks.getActiveAddonsRepo).toHaveBeenCalledWith();
    });

    it("returns null when an addon is not found", async () => {
        repoMocks.getAddonByIdRepo.mockResolvedValue(null);

        const result = await getAddonById(addonId);

        expect(result).toBeNull();
        expect(repoMocks.getAddonByIdRepo).toHaveBeenCalledWith(addonId);
    });

    it("validates and forwards a partial addon update", async () => {
        const updated = { ...addonRow, price: "75.50" };
        repoMocks.getAddonByIdRepo.mockResolvedValue(addonRow);
        repoMocks.updateAddonRepo.mockResolvedValue(updated);

        const result = await updateAddon(
            addonId,
            { price: 75.5 },
            { actorId },
        );

        expect(result).toEqual(updated);
        expect(repoMocks.updateAddonRepo).toHaveBeenCalledWith(
            addonId,
            { price: "75.50" },
            { actorId },
        );
    });

    it("returns null without updating a missing addon", async () => {
        repoMocks.getAddonByIdRepo.mockResolvedValue(null);

        const result = await updateAddon(
            addonId,
            { name: "Updated add-on" },
            { actorId },
        );

        expect(result).toBeNull();
        expect(repoMocks.updateAddonRepo).not.toHaveBeenCalled();
    });

    it("rejects an invalid update before calling the repository", async () => {
        repoMocks.getAddonByIdRepo.mockResolvedValue(addonRow);

        await expect(
            updateAddon(addonId, { allowsQuantity: "yes" as never }, { actorId }),
        ).rejects.toThrow();

        expect(repoMocks.updateAddonRepo).not.toHaveBeenCalled();
    });

    it("deactivates an addon and returns null when missing", async () => {
        const deactivated = { ...addonRow, isActive: false };
        repoMocks.deactivateAddonRepo.mockResolvedValue(deactivated);

        const result = await deactivateAddon(addonId, { actorId });

        expect(result).toEqual(deactivated);
        expect(repoMocks.deactivateAddonRepo).toHaveBeenCalledWith(addonId, {
            actorId,
        });

        repoMocks.deactivateAddonRepo.mockResolvedValueOnce(null);
        const missing = await deactivateAddon(addonId, { actorId });

        expect(missing).toBeNull();
    });
});
