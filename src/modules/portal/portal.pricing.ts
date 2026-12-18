import { countExtraGuests } from "@/modules/booking/booking.rules";

import type {
    PortalAddon,
    PortalDraft,
    PortalGuestCounts,
    PortalPackage,
} from "./portal.types";

/**
 * Display-only estimates for the portal UI, in centavos. They follow the same
 * extra-guest rules as the booking service, but the server recomputes every
 * price from the database before creating a reservation.
 */
export function getSessionPrice(
    pack: PortalPackage,
    extended: boolean,
): number {
    if (extended) {
        return pack.price * 2;
    }

    return pack.price;
}

export function getSessionMinutes(
    pack: PortalPackage,
    extended: boolean,
): number {
    if (extended) {
        return pack.minutes * 2;
    }

    return pack.minutes;
}

export function getExtraGuestTotal(
    pack: PortalPackage,
    guests: PortalGuestCounts,
): number {
    const extras = countExtraGuests(guests, pack);

    return (
        extras.extraAdults * pack.extraAdultPrice +
        extras.extraChildren * pack.extraChildPrice +
        extras.extraPets * pack.extraPetPrice
    );
}

export function getSelectedAddons(
    addons: PortalAddon[],
    selectedIds: string[],
): PortalAddon[] {
    return addons.filter((addon) => selectedIds.includes(addon.id));
}

export function getAddonTotal(
    addons: PortalAddon[],
    selectedIds: string[],
): number {
    return getSelectedAddons(addons, selectedIds).reduce(
        (sum, addon) => sum + addon.price,
        0,
    );
}

export function getBookingTotal(
    pack: PortalPackage,
    draft: PortalDraft,
    addons: PortalAddon[],
): number {
    const sessionPrice = getSessionPrice(pack, draft.extended);
    const extras = getExtraGuestTotal(pack, draft.guests);
    const addonTotal = getAddonTotal(addons, draft.addonIds);

    return sessionPrice + extras + addonTotal;
}

/** A centavo amount as pesos: 50000 is "₱500" and 4050 is "₱40.50". */
export function formatPeso(cents: number): string {
    let fractionDigits = 0;
    if (cents % 100 !== 0) {
        fractionDigits = 2;
    }

    return `₱${(cents / 100).toLocaleString("en-US", {
        minimumFractionDigits: fractionDigits,
        maximumFractionDigits: fractionDigits,
    })}`;
}

/** A decimal peso string from the database ("150.00") as whole centavos. */
export function toCentavos(amount: string): number {
    const [pesos, centavos = ""] = amount.split(".");
    return Number(pesos) * 100 + Number(centavos.padEnd(2, "0").slice(0, 2));
}

export function isValidEmail(value: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}
