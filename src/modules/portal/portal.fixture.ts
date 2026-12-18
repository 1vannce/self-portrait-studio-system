import type {
    PortalAddon,
    PortalBackdrop,
    PortalDay,
    PortalInitialData,
    PortalPackage,
} from "./portal.types";

/**
 * Phase 1 fixture data for /portal. It mirrors the shape Phase 2 will load from
 * the booking services so replacing the loader should not change the UI.
 * Everything here must stay serializable because PortalView passes it to a client component.
 */
const baseBookedStarts = [525, 540, 600, 660, 675];

// Mock availability is expressed as minutes from midnight. Each day adds a
// different set of held starts based on parity so the schedule varies.

function buildBookedStartsByDay(): Record<number, number[]> {
    const result: Record<number, number[]> = {};

    for (let day = 1; day <= 31; day += 1) {
        let daySpecific = [615, 780, 945];
        if (day % 2 === 0) {
            daySpecific = [570, 825, 900];
        }
        result[day] = [...baseBookedStarts, ...daySpecific];
    }

    return result;
}

function buildDays(): PortalDay[] {
    const fullDays = [20, 25];
    const days: PortalDay[] = [];

    for (let day = 1; day <= 31; day += 1) {
        days.push({
            day,
            isFull: fullDays.includes(day),
        });
    }

    return days;
}

const packages: PortalPackage[] = [
    {
        id: "solo",
        name: "Solo / Duo",
        optionTitle: "Solo/Duo",
        price: 500,
        priceLabel: "₱500",
        minutes: 15,
        includedPax: 2,
        maxPax: 2,
        optionDescription:
            "For solo stars, sweet duos, and everything in between.",
        chips: ["15 min", "2 people", "2 prints", "5 soft copies", "1 backdrop"],
        imageKey: "solo",
        imageAlt: "Solo portrait session at OH MEDIA",
        crop: "solo",
        isQuoteOnly: false,
        allowsMultipleBackdrops: false,
        extraAdultPrice: 150,
        extraChildPrice: 100,
        extraPetPrice: 100,
        freePets: 2,
    },
    {
        id: "squad",
        name: "Squad",
        optionTitle: "Squad",
        price: 1000,
        priceLabel: "₱1,000",
        minutes: 30,
        includedPax: 4,
        maxPax: 4,
        optionDescription:
            "Your favorite people, your best angles, one fun session.",
        chips: [
            "30 min",
            "4 people",
            "4 prints",
            "10 soft copies",
            "Any backdrops",
        ],
        imageKey: "squad",
        imageAlt: "Group of friends posing for a Squad session",
        crop: "squad",
        isQuoteOnly: false,
        allowsMultipleBackdrops: true,
        extraAdultPrice: 150,
        extraChildPrice: 100,
        extraPetPrice: 100,
        freePets: 2,
    },
    {
        id: "custom",
        name: "Custom Package",
        optionTitle: "Custom Package",
        price: 0,
        priceLabel: "By quote",
        minutes: 0,
        includedPax: 8,
        maxPax: 8,
        optionDescription:
            "Customize your session exactly the way you want it.",
        chips: ["Up to 8 people", "Price by quote"],
        imageKey: "custom",
        imageAlt: "Large group posing for a custom studio session",
        crop: "custom",
        isQuoteOnly: true,
        allowsMultipleBackdrops: true,
        extraAdultPrice: 0,
        extraChildPrice: 0,
        extraPetPrice: 0,
        freePets: 2,
    },
];

const addons: PortalAddon[] = [
    { id: "print", name: "Extra print", price: 40, sub: "₱40 each" },
    { id: "raw", name: "All raw soft copies", price: 250, sub: "₱250" },
    { id: "edit", name: "Advance edit", price: 100, sub: "₱100 / photo" },
    { id: "usb", name: "Flash drive (USB)", price: 250, sub: "₱250" },
];

const backdrops: PortalBackdrop[] = [
    { name: "Brown", color: "#80604D" },
    { name: "White", color: "#F7F4EC" },
    { name: "Black", color: "#202524" },
    { name: "Gray", color: "#A9AEAA" },
];

type PortalFixtureOptions = {
    mapboxToken: string;
    messengerUrl: string;
};

export function getPortalFixtureData(
    options: PortalFixtureOptions,
): PortalInitialData {
    return {
        customer: {
            fullName: "Ana Reyes",
        },
        studio: {
            name: "OH MEDIA Self-Portrait Studio",
            shortName: "OH MEDIA",
            addressLines: [
                "2F Mango Square, General Maxilom Ave.",
                "Cebu City, 6000 Cebu",
            ],
            position: [10.3157, 123.8957],
            mapProvider: "Mapbox",
            mapboxToken: options.mapboxToken,
        },
        packages,
        addons,
        backdrops,
        schedule: {
            monthLabel: "December 2026",
            monthIndex: 11,
            year: 2026,
            today: 16,
            initialWeekStart: 14,
            minWeekStart: 7,
            maxWeekStart: 21,
            openingStart: 480,
            openingEnd: 1080,
            morningStart: 480,
            morningBoundary: 705,
            afternoonStart: 720,
            slotStepMinutes: 15,
            days: buildDays(),
            bookedStartsByDay: buildBookedStartsByDay(),
        },
        messengerUrl: options.messengerUrl,
        bookingLinkExpiresInHours: 24,
    };
}
