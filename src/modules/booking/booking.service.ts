import "server-only";

import {
    ActionError,
    isExclusionViolation,
    isUniqueViolation,
} from "@/lib/actions";
import { STUDIO_SCHEDULE_CONFIG, toMinutes } from "@/db/studio-schedule";
import { CreateBookingDTO } from "@/schemas";

import { getDayAvailabilityForDate } from "../availability/availability.service";
import { resolveBookingLink } from "../booking-links/booking-links.service";
import {
    BookingLinkUsedError,
    createBookingRepo,
    type BookingCustomerPlan,
} from "./booking.repository";
import { formatCents } from "./booking.rules";
import {
    buildSessionTerms,
    isCodeCollision,
    withReservationCodes,
} from "./booking.terms";

export type BookingConfirmation = {
    codes: string[];
    scheduledAt: Date;
    /** Total due at the studio, in pesos with two decimals, before any overtime. */
    total: string;
};

const invalidLinkMessage =
    "This booking link is no longer valid. Ask the studio for a new one.";
const takenMessage = "That time was just taken. Please pick another time.";

function nextStartTime(startTime: string): string {
    // An extension is a second reservation in the next booking interval.
    const next =
        toMinutes(startTime) + STUDIO_SCHEDULE_CONFIG.bookingIntervalMinutes;
    const hours = String(Math.floor(next / 60)).padStart(2, "0");
    const minutes = String(next % 60).padStart(2, "0");
    return `${hours}:${minutes}`;
}

/**
 * Books a session from a customer's personal link. Everything that decides
 * price, time, and identity is read on the server: the customer from the
 * link, the package terms and add-on prices from the database, and the time
 * slot from the availability rules.
 *
 * Callers (the booking route or action) must rate limit it, because anyone can
 * submit a token, and must never log the raw token.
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

    let customerPlan: BookingCustomerPlan;
    if (link.customerId !== null) {
        customerPlan = {
            type: "existing",
            customerId: link.customerId,
            email: data.email,
        };
    } else {
        if (!link.messengerContactId) {
            throw new ActionError("FORBIDDEN", invalidLinkMessage);
        }
        if (!data.name) {
            throw new ActionError("VALIDATION_ERROR", "Enter your full name.");
        }
        customerPlan = {
            type: "new",
            fullName: data.name,
            email: data.email,
            messengerContactId: link.messengerContactId,
        };
    }

    const terms = await buildSessionTerms(data);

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

    const slotTimes = slots.map((slot) => slot!.scheduledAt);
    const totalCents =
        terms.packageCents * slotTimes.length + terms.addonsCents;

    try {
        const created = await withReservationCodes((newCode) =>
            createBookingRepo({
                linkId: link.linkId,
                customer: customerPlan,
                now,
                reservations: slotTimes.map((scheduledAt) => ({
                    ...terms.reservation,
                    scheduledAt,
                    occasion: data.occasion ?? null,
                    code: newCode(),
                })),
                addons: terms.addons,
            }),
        );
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
        if (isUniqueViolation(error) && !isCodeCollision(error)) {
            throw new ActionError(
                "CONFLICT",
                "Some of these details are already in use. Please check them.",
            );
        }
        throw error;
    }
}
