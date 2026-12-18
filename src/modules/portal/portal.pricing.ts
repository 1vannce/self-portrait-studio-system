import type {
    PortalAddon,
    PortalDraft,
    PortalGuestCounts,
    PortalPackage,
} from "./portal.types";

/**
 * Display-only estimates for the portal UI. In Phase 2 the server recomputes
 * every price from database snapshots before creating a reservation.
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
    const extraAdults = Math.max(0, guests.adults - pack.includedPax);
    const extraPets = Math.max(0, guests.pets - pack.freePets);

    return (
        extraAdults * pack.extraAdultPrice +
        guests.children * pack.extraChildPrice +
        extraPets * pack.extraPetPrice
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

export function formatPeso(value: number): string {
    return `₱${value.toLocaleString("en-US")}`;
}

export function isValidEmail(value: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}
