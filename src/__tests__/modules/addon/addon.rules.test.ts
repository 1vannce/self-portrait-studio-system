import { describe, expect, it } from "vitest";

import {
    applyAddonUpdate,
    buildNewAddonState,
    isAddonQuantityAllowed,
} from "@/modules/addon/addon.rules";

const existingState = {
    name: "Extra print",
    description: "One additional 4R print.",
    price: "50.00",
    unit: "piece",
    allowsQuantity: true,
    isActive: true,
};

describe("Addon rules", () => {
    it("builds a new addon with trimmed text and normalized money", () => {
        const state = buildNewAddonState({
            name: "  Extra print  ",
            description: "  One additional 4R print.  ",
            price: 50,
            unit: "  piece  ",
            allowsQuantity: true,
        });

        expect(state).toEqual(existingState);
    });

    it("allows a new addon to be created inactive", () => {
        const state = buildNewAddonState({
            name: "Retired add-on",
            description: "No longer offered.",
            price: "0.00",
            unit: "piece",
            allowsQuantity: false,
            isActive: false,
        });

        expect(state.isActive).toBe(false);
    });

    it("merges partial updates without changing omitted fields", () => {
        const state = applyAddonUpdate(existingState, {
            price: 75.5,
            allowsQuantity: false,
        });

        expect(state).toEqual({
            ...existingState,
            price: "75.50",
            allowsQuantity: false,
        });
    });

    it("locks quantity to one when the addon disallows quantity", () => {
        expect(isAddonQuantityAllowed(false, 1)).toBe(true);
        expect(isAddonQuantityAllowed(false, 2)).toBe(false);
        expect(isAddonQuantityAllowed(true, 3)).toBe(true);
    });
});
