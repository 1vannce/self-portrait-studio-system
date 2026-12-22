/**
 * Booking rules for the customer flow: how many extra guests a group has and
 * which backdrop it starts with. Pure functions, no database.
 *
 * Kids aged 6 to 12 fill a package's included places first, then adults. Only
 * people beyond the included places need the extra-person or extra-kid
 * add-on. Toddlers (0 to 5) are free. The first pets are free, the rest need
 * the extra-pet add-on. Nobody in frame may exceed the package's max pax.
 */

export const FREE_PETS = 2;

/** Add-on units that charge for guests beyond a package's included places. */
export const EXTRA_ADDON_UNITS = {
    adult: "person",
    child: "kid",
    pet: "pet",
} as const;

/** Pesos as a decimal string ("150.00") to whole centavos, without float maths. */
export function toCents(amount: string): number {
    const [pesos, centavos = ""] = amount.split(".");
    return Number(pesos) * 100 + Number(centavos.padEnd(2, "0").slice(0, 2));
}

/** Whole centavos to pesos as a decimal string, ready for a money column. */
export function formatCents(cents: number): string {
    const pesos = Math.floor(cents / 100);
    const centavos = String(cents % 100).padStart(2, "0");
    return `${pesos}.${centavos}`;
}

/** The backdrop colours the studio has. */
export const BACKDROP_COLORS = ["brown", "white", "black", "gray"] as const;

export type Guests = {
    adults: number;
    children: number;
    toddlers: number;
    pets: number;
};

export type PackageLimits = { includedPax: number; maxPax: number };

export type ExtraGuests = {
    extraAdults: number;
    extraChildren: number;
    extraPets: number;
};

/** People in the photo: adults, children, and toddlers (pets are not counted). */
export function countInFrame(guests: Guests): number {
    return guests.adults + guests.children + guests.toddlers;
}

/** The guests that need an extra-person, extra-kid, or extra-pet add-on. */
export function countExtraGuests(
    guests: Guests,
    limits: PackageLimits,
): ExtraGuests {
    const childrenIncluded = Math.min(guests.children, limits.includedPax);
    const placesLeft = limits.includedPax - childrenIncluded;
    const adultsIncluded = Math.min(guests.adults, placesLeft);

    return {
        extraChildren: guests.children - childrenIncluded,
        extraAdults: guests.adults - adultsIncluded,
        extraPets: Math.max(0, guests.pets - FREE_PETS),
    };
}

/** An error message when the group does not fit the package, otherwise null. */
export function checkGroupSize(
    guests: Guests,
    limits: PackageLimits,
): string | null {
    const inFrame = countInFrame(guests);

    if (guests.adults + guests.children < 1) {
        return "At least one adult or child must be in the session.";
    }
    if (inFrame > limits.maxPax) {
        return `This package fits up to ${limits.maxPax} people in the photo.`;
    }
    return null;
}

/**
 * The backdrop stored on the reservation, or null when the choice is invalid:
 * an unknown colour, a repeated colour, or several colours where only one is
 * allowed. Solo/Duo takes exactly one colour.
 * Other packages allow several, and the first one chosen is the starting colour.
 */
export function pickBackdrop(
    backdrops: string[],
    allowsSeveral: boolean,
): string | null {
    if (backdrops.length === 0) {
        return null;
    }
    const known: string[] = [...BACKDROP_COLORS];
    const allKnown = backdrops.every((color) => known.includes(color));
    if (!allKnown || new Set(backdrops).size !== backdrops.length) {
        return null;
    }
    if (!allowsSeveral && backdrops.length > 1) {
        return null;
    }
    return backdrops[0];
}
