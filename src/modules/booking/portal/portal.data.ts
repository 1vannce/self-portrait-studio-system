import {
    listBookingStartTimes,
    STUDIO_SCHEDULE_CONFIG,
    toMinutes,
    toStudioDate,
    type DayAvailability,
} from "@/db/studio-schedule";
import {
    BACKDROP_COLORS,
    EXTRA_ADDON_UNITS,
    FREE_PETS,
    toCents,
} from "@/modules/booking/booking.rules";
import type { ResponseAddonDTO, ResponsePackageDTO } from "@/schemas";

import { formatPeso } from "./portal.pricing";
import type {
    PackageImageKey,
    PortalAddon,
    PortalBackdrop,
    PortalInitialData,
    PortalPackage,
    PortalSchedule,
    PortalStudio,
} from "./portal.types";

/**
 * Turns catalog rows and availability into the serializable view model the
 * portal UI renders. Pure, so it can be tested without a database; the
 * server-only loader in `portal.loader.ts` fetches the inputs.
 */

/** Weeks the customer can page through, starting with the current week. */
export const PORTAL_WEEKS = 3;

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const NOON_MINUTES = 12 * 60;

const STUDIO: Omit<PortalStudio, "mapboxToken"> = {
    name: "OH MEDIA Self-Portrait Studio",
    shortName: "OH MEDIA",
    addressLines: [
        "2F Mango Square, General Maxilom Ave.",
        "Cebu City, 6000 Cebu",
    ],
    position: [10.3157, 123.8957],
};

const BACKDROP_SWATCHES: Record<(typeof BACKDROP_COLORS)[number], string> = {
    brown: "#80604D",
    white: "#F7F4EC",
    black: "#202524",
    gray: "#A9AEAA",
};

const PACKAGE_COPY: Record<
    PackageImageKey,
    { description: string; imageAlt: string }
> = {
    solo: {
        description: "For solo stars, sweet duos, and everything in between.",
        imageAlt: "Solo portrait session at OH MEDIA",
    },
    squad: {
        description: "Your favorite people, your best angles, one fun session.",
        imageAlt: "Group of friends posing for a Squad session",
    },
    custom: {
        description: "Customize your session exactly the way you want it.",
        imageAlt: "Large group posing for a custom studio session",
    },
};

export type ScheduleWindow = {
    /** First and last studio dates shown, "YYYY-MM-DD". */
    from: string;
    to: string;
    year: number;
    monthIndex: number;
    /** Today's day of the month in the studio's time zone. */
    today: number;
    /** Day number of the Monday that starts the first week. */
    weekStart: number;
};

/** The weeks shown to a customer: Monday of this studio week through PORTAL_WEEKS weeks. */
export function getScheduleWindow(now: Date): ScheduleWindow {
    const todayDate = toStudioDate(now);
    const [year, month, today] = todayDate.split("-").map(Number);
    const monthIndex = month - 1;
    const weekday = new Date(Date.UTC(year, monthIndex, today)).getUTCDay();
    const weekStart = today - ((weekday + 6) % 7);
    const first = Date.UTC(year, monthIndex, weekStart);
    const last = first + (PORTAL_WEEKS * 7 - 1) * DAY_MS;

    return {
        from: new Date(first).toISOString().slice(0, 10),
        to: new Date(last).toISOString().slice(0, 10),
        year,
        monthIndex,
        today,
        weekStart,
    };
}

function imageKeyFor(pack: ResponsePackageDTO): PackageImageKey {
    if (pack.isQuoteOnly) {
        return "custom";
    }
    if (pack.includedPax > 2) {
        return "squad";
    }
    return "solo";
}

function chipsFor(pack: ResponsePackageDTO): string[] {
    if (pack.isQuoteOnly || pack.sessionMin === null) {
        return [`Up to ${pack.maxPax} people`, "Price by quote"];
    }
    const inclusions = pack.inclusions
        .split(",")
        .map((item) => item.trim())
        .filter((item) => item.length > 0);
    return [`${pack.sessionMin} min`, ...inclusions];
}

function addonPrice(addons: ResponseAddonDTO[], unit: string): number {
    const addon = addons.find((item) => item.unit === unit);
    if (!addon) {
        return 0;
    }
    return toCents(addon.price);
}

/** Fixed-price packages first, cheapest first, then quote-only packages. */
function comparePackages(a: ResponsePackageDTO, b: ResponsePackageDTO): number {
    if (a.isQuoteOnly !== b.isQuoteOnly) {
        if (a.isQuoteOnly) {
            return 1;
        }
        return -1;
    }
    return toCents(a.price ?? "0") - toCents(b.price ?? "0");
}

export function toPortalPackages(
    packages: ResponsePackageDTO[],
    addons: ResponseAddonDTO[],
): PortalPackage[] {
    const extraAdultPrice = addonPrice(addons, EXTRA_ADDON_UNITS.adult);
    const extraChildPrice = addonPrice(addons, EXTRA_ADDON_UNITS.child);
    const extraPetPrice = addonPrice(addons, EXTRA_ADDON_UNITS.pet);

    return [...packages].sort(comparePackages).map((pack) => {
        const imageKey = imageKeyFor(pack);
        let price = 0;
        let priceLabel = "By quote";
        if (!pack.isQuoteOnly && pack.price !== null) {
            price = toCents(pack.price);
            priceLabel = formatPeso(price);
        }

        return {
            id: pack.id,
            name: pack.name,
            optionTitle: pack.name,
            price,
            priceLabel,
            minutes: pack.sessionMin ?? 0,
            includedPax: pack.includedPax,
            maxPax: pack.maxPax,
            optionDescription: PACKAGE_COPY[imageKey].description,
            chips: chipsFor(pack),
            imageKey,
            imageAlt: PACKAGE_COPY[imageKey].imageAlt,
            crop: imageKey,
            isQuoteOnly: pack.isQuoteOnly,
            // Matches pickBackdrop in the booking service: only Solo/Duo-sized packages take one colour.
            allowsMultipleBackdrops: pack.includedPax > 2,
            extraAdultPrice,
            extraChildPrice,
            extraPetPrice,
            freePets: FREE_PETS,
        };
    });
}

/** Add-ons the customer can pick. Extra guests are charged through the guest counters instead. */
export function toPortalAddons(addons: ResponseAddonDTO[]): PortalAddon[] {
    const guestUnits: string[] = Object.values(EXTRA_ADDON_UNITS);

    return addons
        .filter((addon) => !guestUnits.includes(addon.unit))
        .map((addon) => {
            const price = toCents(addon.price);
            return {
                id: addon.id,
                name: addon.name,
                price,
                sub: formatPeso(price),
                unit: addon.unit,
                allowsQuantity: addon.allowsQuantity,
            };
        });
}

export function toPortalBackdrops(): PortalBackdrop[] {
    return BACKDROP_COLORS.map((color) => ({
        name: color.charAt(0).toUpperCase() + color.slice(1),
        color: BACKDROP_SWATCHES[color],
    }));
}

export function toPortalSchedule(
    window: ScheduleWindow,
    days: DayAvailability[],
): PortalSchedule {
    const startTimes = listBookingStartTimes().map(toMinutes);
    const morning = startTimes.filter((minutes) => minutes < NOON_MINUTES);
    const afternoon = startTimes.filter((minutes) => minutes >= NOON_MINUTES);
    const { openTime, closeTime } = STUDIO_SCHEDULE_CONFIG.operatingHours;
    const firstDay = Date.UTC(window.year, window.monthIndex, window.weekStart);

    const scheduleDays: PortalSchedule["days"] = [];
    const bookedStartsByDay: PortalSchedule["bookedStartsByDay"] = {};
    for (const availability of days) {
        const offset = Math.round(
            (Date.parse(availability.date) - firstDay) / DAY_MS,
        );
        const day = window.weekStart + offset;
        const open = new Set(
            availability.startTimes
                .filter((slot) => slot.status === "open")
                .map((slot) => toMinutes(slot.startTime)),
        );
        // Every step that is not an open start is closed, including the lunch
        // hour, so an extension can never land on a time the server rejects.
        const closed: number[] = [];
        for (
            let minute = toMinutes(openTime);
            minute < toMinutes(closeTime);
            minute += STUDIO_SCHEDULE_CONFIG.bookingIntervalMinutes
        ) {
            if (!open.has(minute)) {
                closed.push(minute);
            }
        }

        scheduleDays.push({ day, isFull: open.size === 0 });
        bookedStartsByDay[day] = closed;
    }

    return {
        monthIndex: window.monthIndex,
        year: window.year,
        today: window.today,
        initialWeekStart: window.weekStart,
        minWeekStart: window.weekStart,
        maxWeekStart: window.weekStart + (PORTAL_WEEKS - 1) * 7,
        openingStart: toMinutes(openTime),
        openingEnd: toMinutes(closeTime),
        morningStart: morning[0] ?? toMinutes(openTime),
        morningBoundary: morning[morning.length - 1] ?? NOON_MINUTES,
        afternoonStart: afternoon[0] ?? NOON_MINUTES,
        slotStepMinutes: STUDIO_SCHEDULE_CONFIG.bookingIntervalMinutes,
        days: scheduleDays,
        bookedStartsByDay,
    };
}

export type PortalDataInput = {
    customerName: string;
    isMessengerContact: boolean;
    linkExpiresAt: Date;
    now: Date;
    packages: ResponsePackageDTO[];
    addons: ResponseAddonDTO[];
    window: ScheduleWindow;
    days: DayAvailability[];
    mapboxToken: string;
    messengerUrl: string;
};

export function toPortalInitialData(input: PortalDataInput): PortalInitialData {
    const hoursLeft = Math.max(
        1,
        Math.ceil((input.linkExpiresAt.getTime() - input.now.getTime()) / HOUR_MS),
    );

    return {
        customer: {
            fullName: input.customerName,
            isMessengerContact: input.isMessengerContact,
        },
        studio: { ...STUDIO, mapboxToken: input.mapboxToken },
        packages: toPortalPackages(input.packages, input.addons),
        addons: toPortalAddons(input.addons),
        backdrops: toPortalBackdrops(),
        schedule: toPortalSchedule(input.window, input.days),
        messengerUrl: input.messengerUrl,
        bookingLinkExpiresInHours: hoursLeft,
    };
}
