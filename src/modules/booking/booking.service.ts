import "server-only";

import { randomInt } from "node:crypto";

import {
    ActionError,
    isExclusionViolation,
    isUniqueViolation,
} from "@/lib/actions";
import { toMinutes } from "@/db/studio-schedule";
import { CreateBookingDTO, type ResponseAddonDTO } from "@/schemas";

import { getActiveAddons } from "../addon/addon.service";
import { getDayAvailabilityForDate } from "../availability/availability.service";
import { resolveBookingLink } from "../booking-links/booking-links.service";
import { getPackageById } from "../package/package.service";
import {
    BookingLinkUsedError,
    createBookingRepo,
    type BookingPlan,
    type BookingReservationPlan,
} from "./booking.repository";
import {
    checkGroupSize,
    countExtraGuests,
    countInFrame,
    pickBackdrop,
} from "./booking.rules";

export type BookingConfirmation = {
    codes: string[];
    scheduledAt: Date;
    /** Total due at the studio, in pesos with two decimals, before any overtime. */
    total: string;
};

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE_ATTEMPTS = 5;
const EXTRA_ADDON_UNITS = { adult: "person", child: "kid", pet: "pet" } as const;
const invalidLinkMessage =
    "This booking link is no longer valid. Ask the studio for a new one.";
const takenMessage = "That time was just taken. Please pick another time.";

function newReservationCode(): string {
    let suffix = "";
    for (let index = 0; index < 6; index += 1) {
        suffix += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
    }
    return `RES-${suffix}`;
}

function toCents(amount: string): number {
    return Math.round(Number(amount) * 100);
}

function formatCents(cents: number): string {
    return (cents / 100).toFixed(2);
}

function nextStartTime(startTime: string): string {
    const next = toMinutes(startTime) + 60;
    const hours = String(Math.floor(next / 60)).padStart(2, "0");
    const minutes = String(next % 60).padStart(2, "0");
    return `${hours}:${minutes}`;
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
 * Books a session from a customer's personal link. Everything that decides
 * price, time, and identity is read on the server: the customer from the
 * link, the package terms and add-on prices from the database, and the time
 * slot from the availability rules.
 */
export async function createBooking(
    input: CreateBookingDTO,
    now: Date = new Date(),
): Promise<BookingConfirmation> {
    const data = CreateBookingDTO.parse(input);

    const link = await resolveBookingLink(data.token, now);
    if (!link) {
        throw new ActionError("FORBIDDEN", invalidLinkMessage);
    }

    const pack = await getPackageById(data.packageId);
    if (
        !pack ||
        !pack.isActive ||
        pack.isQuoteOnly ||
        pack.price === null ||
        pack.sessionMin === null
    ) {
        throw new ActionError("NOT_FOUND", "Choose an available package.");
    }

    const sizeProblem = checkGroupSize(data.guests, pack);
    if (sizeProblem) {
        throw new ActionError("VALIDATION_ERROR", sizeProblem);
    }

    const backdrop = pickBackdrop(
        data.backdrops.map((name) => name.toLowerCase()),
        pack.includedPax > 2,
    );
    if (!backdrop) {
        throw new ActionError(
            "VALIDATION_ERROR",
            "Choose one backdrop color for this package.",
        );
    }

    const day = await getDayAvailabilityForDate(data.date, now);
    const wanted = [data.startTime];
    if (data.extended) {
        wanted.push(nextStartTime(data.startTime));
    }
    const slots = wanted.map((startTime) =>
        day.startTimes.find((slot) => slot.startTime === startTime),
    );
    if (slots.some((slot) => !slot || slot.status !== "open")) {
        throw new ActionError("CONFLICT", takenMessage);
    }

    const activeAddons = await getActiveAddons();
    const extras = countExtraGuests(data.guests, pack);
    const addonLines: BookingPlan["addons"] = [];
    const extraLines = [
        [EXTRA_ADDON_UNITS.adult, extras.extraAdults],
        [EXTRA_ADDON_UNITS.child, extras.extraChildren],
        [EXTRA_ADDON_UNITS.pet, extras.extraPets],
    ] as const;
    for (const [unit, quantity] of extraLines) {
        if (quantity > 0) {
            const addon = findAddonByUnit(activeAddons, unit);
            addonLines.push({
                addonId: addon.id,
                quantity,
                unitPrice: addon.price,
            });
        }
    }

    const extraUnits: string[] = Object.values(EXTRA_ADDON_UNITS);
    const chosenIds = new Set<string>();
    for (const choice of data.addons) {
        const addon = activeAddons.find((item) => item.id === choice.addonId);
        if (!addon || extraUnits.includes(addon.unit)) {
            throw new ActionError("VALIDATION_ERROR", "Choose available add-ons.");
        }
        if (chosenIds.has(addon.id)) {
            throw new ActionError("VALIDATION_ERROR", "Each add-on can be chosen once.");
        }
        chosenIds.add(addon.id);
        addonLines.push({
            addonId: addon.id,
            quantity: addon.allowsQuantity ? choice.quantity : 1,
            unitPrice: addon.price,
        });
    }

    const slotTimes = slots.map((slot) => slot!.scheduledAt);
    const reservationFor = (scheduledAt: Date): BookingReservationPlan => ({
        code: "",
        packageId: pack.id,
        scheduledAt,
        pax: countInFrame(data.guests),
        pets: data.guests.pets,
        occasion: data.occasion ?? null,
        backdrop,
        packagePrice: pack.price!,
        sessionMin: pack.sessionMin!,
        overtimeIntervalMin: pack.overtimeIntervalMin,
        overtimeRate: pack.overtimeRate,
    });

    const totalCents =
        toCents(pack.price) * slotTimes.length +
        addonLines.reduce(
            (sum, line) => sum + toCents(line.unitPrice) * line.quantity,
            0,
        );

    for (let attempt = 1; attempt <= CODE_ATTEMPTS; attempt += 1) {
        const plan: BookingPlan = {
            linkId: link.linkId,
            customerId: link.customerId,
            email: data.email,
            now,
            reservations: slotTimes.map((scheduledAt) => ({
                ...reservationFor(scheduledAt),
                code: newReservationCode(),
            })),
            addons: addonLines,
        };

        try {
            const created = await createBookingRepo(plan);
            return {
                codes: created.map((row) => row.code),
                scheduledAt: slotTimes[0],
                total: formatCents(totalCents),
            };
        } catch (error) {
            if (error instanceof BookingLinkUsedError) {
                throw new ActionError("FORBIDDEN", invalidLinkMessage);
            }
            if (isExclusionViolation(error)) {
                throw new ActionError("CONFLICT", takenMessage);
            }
            // A code collision is the only unique constraint this insert can hit.
            if (!isUniqueViolation(error) || attempt === CODE_ATTEMPTS) {
                throw error;
            }
        }
    }

    throw new ActionError("UNKNOWN", "Could not complete the booking.");
}
