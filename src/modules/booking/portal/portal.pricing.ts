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

export type SelectedAddon = {
    addon: PortalAddon;
    quantity: number;
    /** Price times quantity, in centavos. */
    lineTotal: number;
};

/** The chosen add-ons in catalog order. */
export function getSelectedAddons(
    addons: PortalAddon[],
    quantities: Record<string, number>,
): SelectedAddon[] {
    return addons
        .filter((addon) => addon.id in quantities)
        .map((addon) => {
            const quantity = quantities[addon.id];
            return { addon, quantity, lineTotal: addon.price * quantity };
        });
}

export function getAddonTotal(
    addons: PortalAddon[],
    quantities: Record<string, number>,
): number {
    return getSelectedAddons(addons, quantities).reduce(
        (sum, item) => sum + item.lineTotal,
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
    const addonTotal = getAddonTotal(addons, draft.addonQuantities);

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

export function isValidEmail(value: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}
