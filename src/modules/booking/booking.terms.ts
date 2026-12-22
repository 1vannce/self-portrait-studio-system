import "server-only";

import { randomInt } from "node:crypto";

import { ActionError } from "@/lib/actions";
import type { CreateBookingDTO, ResponseAddonDTO } from "@/schemas";

import { getActiveAddons } from "../addon/addon.service";
import { getPackageById } from "../package/package.service";
import type { BookingPlan, BookingReservationPlan } from "./booking.repository";
import {
    checkGroupSize,
    countExtraGuests,
    countInFrame,
    EXTRA_ADDON_UNITS,
    pickBackdrop,
    toCents,
} from "./booking.rules";

/** What is chosen for a session, by a customer or by staff. */
export type SessionChoices = Pick<
    CreateBookingDTO,
    "packageId" | "guests" | "backdrops" | "addons"
>;

export type SessionTerms = {
    /** The package's price snapshot and who is in the session. */
    reservation: Omit<
        BookingReservationPlan,
        "code" | "scheduledAt" | "occasion"
    >;
    addons: BookingPlan["addons"];
    packageCents: number;
    addonsCents: number;
};

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE_ATTEMPTS = 5;
const CODE_CONSTRAINT = "reservations_code_unique";

/** True only when the insert failed because the random reservation code already exists. */
export function isCodeCollision(error: unknown): boolean {
    if (typeof error !== "object" || error === null) {
        return false;
    }
    if ("constraint_name" in error && error.constraint_name === CODE_CONSTRAINT) {
        return true;
    }
    return "cause" in error && isCodeCollision(error.cause);
}

function newReservationCode(): string {
    let suffix = "";
    for (let index = 0; index < 6; index += 1) {
        suffix += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
    }
    return `RES-${suffix}`;
}

/** Runs `save` with fresh reservation codes, again if a code is already taken. */
export async function withReservationCodes<T>(
    save: (newCode: () => string) => Promise<T>,
): Promise<T> {
    for (let attempt = 1; attempt < CODE_ATTEMPTS; attempt += 1) {
        try {
            return await save(newReservationCode);
        } catch (error) {
            if (!isCodeCollision(error)) {
                throw error;
            }
        }
    }
    return save(newReservationCode);
}

function findAddonByUnit(addons: ResponseAddonDTO[], unit: string) {
    const addon = addons.find((item) => item.unit === unit);
    if (!addon) {
        throw new ActionError(
            "UNKNOWN",
            "Booking is temporarily unavailable. Please contact the studio.",
        );
    }
    return addon;
}

/**
 * Checks what was chosen against the package and prices it. Prices and package
 * terms are read from the database, never from the input.
 */
export async function buildSessionTerms(
    choices: SessionChoices,
): Promise<SessionTerms> {
    const pack = await getPackageById(choices.packageId);
    if (
        !pack ||
        !pack.isActive ||
        pack.isQuoteOnly ||
        pack.price === null ||
        pack.sessionMin === null
    ) {
        throw new ActionError("NOT_FOUND", "Choose an available package.");
    }

    const sizeProblem = checkGroupSize(choices.guests, pack);
    if (sizeProblem) {
        throw new ActionError("VALIDATION_ERROR", sizeProblem);
    }

    const backdrop = pickBackdrop(
        choices.backdrops.map((name) => name.toLowerCase()),
        pack.includedPax > 2,
    );
    if (!backdrop) {
        throw new ActionError(
            "VALIDATION_ERROR",
            "Choose one backdrop color for this package.",
        );
    }

    const activeAddons = await getActiveAddons();
    const extras = countExtraGuests(choices.guests, pack);
    const addons: BookingPlan["addons"] = [];
    const extraLines = [
        [EXTRA_ADDON_UNITS.adult, extras.extraAdults],
        [EXTRA_ADDON_UNITS.child, extras.extraChildren],
        [EXTRA_ADDON_UNITS.pet, extras.extraPets],
    ] as const;
    for (const [unit, quantity] of extraLines) {
        if (quantity > 0) {
            const addon = findAddonByUnit(activeAddons, unit);
            addons.push({
                addonId: addon.id,
                quantity,
                unitPrice: addon.price,
            });
        }
    }

    const extraUnits: string[] = Object.values(EXTRA_ADDON_UNITS);
    const chosenIds = new Set<string>();
    for (const choice of choices.addons) {
        const addon = activeAddons.find((item) => item.id === choice.addonId);
        if (!addon || extraUnits.includes(addon.unit)) {
            throw new ActionError("VALIDATION_ERROR", "Choose available add-ons.");
        }
        if (chosenIds.has(addon.id)) {
            throw new ActionError("VALIDATION_ERROR", "Each add-on can be chosen once.");
        }
        chosenIds.add(addon.id);

        let quantity = 1;
        if (addon.allowsQuantity) {
            quantity = choice.quantity;
        }
        addons.push({ addonId: addon.id, quantity, unitPrice: addon.price });
    }

    let addonsCents = 0;
    for (const line of addons) {
        addonsCents += toCents(line.unitPrice) * line.quantity;
    }

    return {
        reservation: {
            packageId: pack.id,
            pax: countInFrame(choices.guests),
            pets: choices.guests.pets,
            backdrop,
            packagePrice: pack.price,
            sessionMin: pack.sessionMin,
            overtimeIntervalMin: pack.overtimeIntervalMin,
            overtimeRate: pack.overtimeRate,
        },
        addons,
        packageCents: toCents(pack.price),
        addonsCents,
    };
}
