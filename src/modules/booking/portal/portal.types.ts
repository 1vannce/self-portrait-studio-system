/**
 * Serializable view models shared by the server entry and client portal.
 * Keep database rows and server-only helpers out of this file.
 *
 * Every money field is a whole number of centavos (₱500 is 50000), so the
 * display estimates never add floating-point pesos.
 */
export type PortalStep = 1 | 2 | 3 | 4;

export type SessionPart = "packages" | "schedule";

export type SchedulePeriod = "morning" | "afternoon";

export type CountKey = "adults" | "children" | "toddlers" | "pets";

export type PortalGuestCounts = Record<CountKey, number>;

export type PackageImageKey = "solo" | "squad" | "custom";

export type PackageCropKey = "solo" | "squad" | "custom";

export type PortalPackage = {
    id: string;
    name: string;
    optionTitle: string;
    price: number;
    priceLabel: string;
    minutes: number;
    includedPax: number;
    maxPax: number;
    optionDescription: string;
    chips: string[];
    imageKey: PackageImageKey;
    imageAlt: string;
    crop: PackageCropKey;
    isQuoteOnly: boolean;
    allowsMultipleBackdrops: boolean;
    extraAdultPrice: number;
    extraChildPrice: number;
    extraPetPrice: number;
    freePets: number;
};

export type PortalAddon = {
    id: string;
    name: string;
    price: number;
    sub: string;
    /** What the price is charged per, such as "session" or "photo". */
    unit: string;
    /** False means one unit at most, such as the raw soft copies. */
    allowsQuantity: boolean;
};

export type PortalBackdrop = {
    name: string;
    color: string;
};

export type PortalDay = {
    day: number;
    isFull: boolean;
};

/**
 * A window of studio days. `day` numbers count from the first of
 * `monthIndex`/`year` and may run past the month's end (32 is the next
 * month's 1st), so a window can cross into the next month.
 */
export type PortalSchedule = {
    monthIndex: number;
    year: number;
    today: number;
    initialWeekStart: number;
    minWeekStart: number;
    maxWeekStart: number;
    openingStart: number;
    openingEnd: number;
    morningStart: number;
    morningBoundary: number;
    afternoonStart: number;
    slotStepMinutes: number;
    days: PortalDay[];
    bookedStartsByDay: Record<number, number[]>;
};

export type PortalStudio = {
    name: string;
    shortName: string;
    addressLines: string[];
    position: [number, number];
    mapboxToken: string;
};

export type PortalInitialData = {
    customer: {
        fullName: string;
        /** True when the link belongs to a Messenger contact with no customer yet. */
        isMessengerContact: boolean;
    };
    studio: PortalStudio;
    packages: PortalPackage[];
    addons: PortalAddon[];
    backdrops: PortalBackdrop[];
    schedule: PortalSchedule;
    messengerUrl: string;
    bookingLinkExpiresInHours: number;
};

export type PortalDraft = {
    packageId: string;
    day: number | null;
    time: string;
    extended: boolean;
    name: string;
    email: string;
    guests: PortalGuestCounts;
    backdrops: string[];
    /** Chosen add-ons: add-on id to quantity, 1 or more. */
    addonQuantities: Record<string, number>;
    occasion: string;
};

/** What the server returned for a created booking. */
export type PortalConfirmation = {
    /** One reservation code per booked hour (two when extended). */
    codes: string[];
    /** Total due at the studio before overtime, in centavos, as the server computed it. */
    total: number;
};

export type PortalDraftDetails = Pick<
    PortalDraft,
    "name" | "email" | "guests" | "backdrops" | "addonQuantities" | "occasion"
>;
