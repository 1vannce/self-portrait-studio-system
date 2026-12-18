import { getDayAvailability } from "@/db/studio-schedule";
import { buildSeedData } from "@/db/seed-data";
import {
    getScheduleWindow,
    toPortalInitialData,
} from "@/modules/booking/portal/portal.data";
import { ResponseAddonDTO, ResponsePackageDTO } from "@/schemas";

/** Friday 18 December 2026, 9:30 AM in Manila. */
export const NOW = new Date("2026-12-18T01:30:00Z");

/** Portal data built from the seed catalog, as the loader would build it. */
export function createPortalData(
    heldStarts: Date[] = [],
    blockedDates: string[] = [],
) {
    const seed = buildSeedData(NOW);
    const window = getScheduleWindow(NOW);
    const days = [];
    for (
        let time = Date.parse(window.from);
        time <= Date.parse(window.to);
        time += 24 * 60 * 60 * 1000
    ) {
        const date = new Date(time).toISOString().slice(0, 10);
        days.push(
            getDayAvailability({
                date,
                now: NOW,
                isBlocked: blockedDates.includes(date),
                heldStarts,
            }),
        );
    }

    return toPortalInitialData({
        customerName: "Ana Reyes",
        isMessengerContact: false,
        linkExpiresAt: new Date(NOW.getTime() + 24 * 60 * 60 * 1000),
        now: NOW,
        packages: seed.packages.map((pack) => ResponsePackageDTO.parse(pack)),
        addons: seed.addons
            .filter((addon) => addon.isActive)
            .map((addon) => ResponseAddonDTO.parse(addon)),
        window,
        days,
        mapboxToken: "",
        messengerUrl: "https://m.me/",
    });
}
