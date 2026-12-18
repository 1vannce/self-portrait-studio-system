import { beforeEach, describe, expect, it, vi } from "vitest";

import { ActionError } from "@/lib/actions";

const authMocks = vi.hoisted(() => ({
    requireAdmin: vi.fn(),
}));

const serviceMocks = vi.hoisted(() => ({
    createAddon: vi.fn(),
    getAllAddons: vi.fn(),
    getActiveAddons: vi.fn(),
    getAddonById: vi.fn(),
    updateAddon: vi.fn(),
    deactivateAddon: vi.fn(),
}));

const revalidatePathMock = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth", () => authMocks);
vi.mock("@/modules/addon/addon.service", () => serviceMocks);
vi.mock("next/cache", () => ({ revalidatePath: revalidatePathMock }));

import {
    createAddonAction,
    deactivateAddonAction,
    getActiveAddonsAction,
    getAllAddonsAction,
    getAddonByIdAction,
    updateAddonAction,
} from "@/modules/addon/addon.actions";

const addonId = "550e8400-e29b-41d4-a716-446655440000";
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

const addonInput = {
    name: "Extra print",
    description: "One additional 4R print.",
    price: "50.00",
    unit: "piece",
    allowsQuantity: true,
};

describe("Addon actions", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        authMocks.requireAdmin.mockResolvedValue(actor);
        serviceMocks.createAddon.mockResolvedValue(addonRow);
        serviceMocks.getAllAddons.mockResolvedValue([addonRow]);
        serviceMocks.getActiveAddons.mockResolvedValue([addonRow]);
        serviceMocks.getAddonById.mockResolvedValue(addonRow);
        serviceMocks.updateAddon.mockResolvedValue(addonRow);
        serviceMocks.deactivateAddon.mockResolvedValue(addonRow);
    });

    it("denies addon reads and writes when admin authorization fails", async () => {
        authMocks.requireAdmin.mockRejectedValue(
            new ActionError("FORBIDDEN", "Admin access is required."),
        );

        const createResult = await createAddonAction(addonInput);
        const listResult = await getAllAddonsAction();
        const activeResult = await getActiveAddonsAction();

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
        expect(serviceMocks.createAddon).not.toHaveBeenCalled();
        expect(serviceMocks.getAllAddons).not.toHaveBeenCalled();
        expect(serviceMocks.getActiveAddons).not.toHaveBeenCalled();
    });

    it("creates an addon with a server-resolved actor id", async () => {
        const result = await createAddonAction({
            ...addonInput,
            name: "  Extra print  ",
            price: 50,
        });

        expect(result).toEqual({ success: true, data: addonRow });
        expect(serviceMocks.createAddon).toHaveBeenCalledWith(
            {
                ...addonInput,
                name: "Extra print",
                price: "50.00",
            },
            { actorId },
        );
        expect(revalidatePathMock).toHaveBeenCalledWith("/packages");
    });

    it("returns validation errors without calling the service", async () => {
        const result = await createAddonAction({
            ...addonInput,
            price: "invalid",
        });

        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.code).toBe("VALIDATION_ERROR");
        }
        expect(serviceMocks.createAddon).not.toHaveBeenCalled();
    });

    it("validates route ids, updates addons, and reports missing records", async () => {
        const invalidId = await getAddonByIdAction("not-a-uuid");
        expect(invalidId).toMatchObject({
            success: false,
            code: "VALIDATION_ERROR",
        });

        const updateResult = await updateAddonAction(addonId, {
            name: "  Updated add-on  ",
        });
        expect(updateResult).toEqual({ success: true, data: addonRow });
        expect(serviceMocks.updateAddon).toHaveBeenCalledWith(
            addonId,
            { name: "Updated add-on" },
            { actorId },
        );
        expect(revalidatePathMock).toHaveBeenCalledWith("/packages");

        serviceMocks.getAddonById.mockResolvedValueOnce(null);
        const missing = await getAddonByIdAction(addonId);
        expect(missing).toEqual({
            success: false,
            code: "NOT_FOUND",
            error: "Add-on not found.",
        });

        serviceMocks.updateAddon.mockResolvedValueOnce(null);
        const missingUpdate = await updateAddonAction(addonId, {
            name: "Updated add-on",
        });
        expect(missingUpdate).toMatchObject({
            success: false,
            code: "NOT_FOUND",
        });
    });

    it("deactivates an addon with the server-resolved actor", async () => {
        const result = await deactivateAddonAction(addonId);

        expect(result).toEqual({ success: true, data: addonRow });
        expect(serviceMocks.deactivateAddon).toHaveBeenCalledWith(addonId, {
            actorId,
        });
        expect(revalidatePathMock).toHaveBeenCalledWith("/packages");

        serviceMocks.deactivateAddon.mockResolvedValueOnce(null);
        const missing = await deactivateAddonAction(addonId);
        expect(missing).toEqual({
            success: false,
            code: "NOT_FOUND",
            error: "Add-on not found.",
        });
    });
});
