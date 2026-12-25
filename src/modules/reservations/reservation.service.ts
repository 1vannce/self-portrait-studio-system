import "server-only";

import {
    STUDIO_SCHEDULE_CONFIG,
    studioDayBounds,
    toStudioDate,
    type DayAvailability,
} from "@/db/studio-schedule";
import { ActionError, isExclusionViolation } from "@/lib/actions";
import {
    CreateStaffReservationDTO,
    RescheduleReservationDTO,
    ReservationReadDTO,
    SetReservationAddonDTO,
    reservationCodeSchema,
    uuidSchema,
    type ReservationReadDTO as ReservationRead,
} from "@/schemas";

import { getAddonById } from "../addon/addon.service";
import { getDayAvailabilityForDate } from "../availability/availability.service";
import { buildSessionTerms, withReservationCodes } from "../booking/booking.terms";
import {
    changeReservationRepo,
    getReservationByCodeRepo,
    getReservationByIdRepo,
    insertStaffReservationRepo,
    listReservationsRepo,
    MobileBelongsToAnotherError,
    setReservationAddonRepo,
    type ReservationChanges,
} from "./reservation.repository";
import {
    addonChangeProblem,
    overtimeAt,
    statusAfter,
    stepProblem,
    type ReservationStep,
} from "./reservation.rules";

type StaffActor = { actorId: string };
/** The app itself, such as the closing job. The audit log shows it as System. */
type SystemActor = { actorId: null };

const slotTakenMessage = "That time is no longer open. Pick another time.";
const notFoundMessage = "Reservation not found.";

function parseReservation(record: ReservationRead): ReservationRead {
    return ReservationReadDTO.parse(record);
}

export async function listReservations(): Promise<ReservationRead[]> {
    const rows = await listReservationsRepo();
    return rows.map(parseReservation);
}

export async function getReservationById(
    id: string,
): Promise<ReservationRead | null> {
    const reservationId = uuidSchema.parse(id);
    const record = await getReservationByIdRepo(reservationId);

    if (!record) {
        return null;
    }

    return parseReservation(record);
}

export async function getReservationByCode(
    code: string,
): Promise<ReservationRead | null> {
    const reservationCode = reservationCodeSchema.parse(code);
    const record = await getReservationByCodeRepo(reservationCode);

    if (!record) {
        return null;
    }

    return parseReservation(record);
}

/** Reservations scheduled on the studio's current day, earliest first. */
export async function listTodayReservations(
    now: Date = new Date(),
): Promise<ReservationRead[]> {
    const { start, end } = studioDayBounds(toStudioDate(now));
    const rows = await listReservationsRepo({ from: start, to: end });
    return rows.map(parseReservation).reverse();
}

async function reloadReservation(id: string): Promise<ReservationRead> {
    const record = await getReservationById(id);
    if (!record) {
        throw new ActionError("NOT_FOUND", notFoundMessage);
    }
    return record;
}

/**
 * Start times staff can give out. A walk-in may also take the hour already
 * running, because the customer is in the studio.
 */
export async function getStaffStartTimes(
    kind: CreateStaffReservationDTO["kind"],
    date: string,
    now: Date = new Date(),
): Promise<DayAvailability> {
    if (kind === "scheduled") {
        return getDayAvailabilityForDate(date, now);
    }
    const intervalMs = STUDIO_SCHEDULE_CONFIG.bookingIntervalMinutes * 60 * 1000;
    return getDayAvailabilityForDate(
        date,
        new Date(now.getTime() - intervalMs),
    );
}

async function requireOpenSlot(
    kind: CreateStaffReservationDTO["kind"],
    date: string,
    startTime: string,
    now: Date,
): Promise<Date> {
    const day = await getStaffStartTimes(kind, date, now);
    const slot = day.startTimes.find((item) => item.startTime === startTime);
    if (!slot || slot.status !== "open") {
        throw new ActionError("CONFLICT", slotTakenMessage);
    }
    return slot.scheduledAt;
}

/** Turns a lost race for a time slot into a message staff can act on. */
function toStaffError(error: unknown): unknown {
    if (isExclusionViolation(error)) {
        return new ActionError("CONFLICT", slotTakenMessage);
    }
    if (error instanceof MobileBelongsToAnotherError) {
        return new ActionError(
            "CONFLICT",
            `That mobile number is saved for ${error.fullName}. Use that name, or leave the number blank.`,
        );
    }
    return error;
}

/**
 * Creates a reservation at the front desk. A walk-in is always for today and
 * starts as checked in. Prices and terms come from the database.
 */
export async function createStaffReservation(
    input: CreateStaffReservationDTO,
    actor: StaffActor,
    now: Date = new Date(),
): Promise<ReservationRead> {
    const data = CreateStaffReservationDTO.parse(input);
    if (data.kind === "walk_in" && data.date !== toStudioDate(now)) {
        throw new ActionError("VALIDATION_ERROR", "A walk-in is for today only.");
    }

    const terms = await buildSessionTerms(data);
    const scheduledAt = await requireOpenSlot(
        data.kind,
        data.date,
        data.startTime,
        now,
    );

    const initialStatus = {
        walk_in: "checked_in",
        scheduled: "confirmed",
    } as const;

    try {
        const id = await withReservationCodes((newCode) =>
            insertStaffReservationRepo(
                {
                    customer: {
                        fullName: data.fullName,
                        email: data.email,
                        mobile: data.mobile ?? null,
                    },
                    kind: data.kind,
                    status: initialStatus[data.kind],
                    reservation: {
                        ...terms.reservation,
                        scheduledAt,
                        occasion: data.occasion ?? null,
                        code: newCode(),
                    },
                    addons: terms.addons,
                },
                { actorId: actor.actorId, now },
            ),
        );
        return await reloadReservation(id);
    } catch (error) {
        throw toStaffError(error);
    }
}

/** Saves one status step with its audit entry, or throws and changes nothing. */
export async function applyReservationStep(
    id: string,
    step: ReservationStep,
    actor: StaffActor | SystemActor,
    now: Date,
): Promise<void> {
    const reservationId = uuidSchema.parse(id);
    const found = await changeReservationRepo(
        reservationId,
        (current) => {
            const problem = stepProblem(step, current, now);
            if (problem) {
                throw new ActionError("CONFLICT", problem);
            }

            const changes: ReservationChanges = { status: statusAfter(step) };
            if (step === "start_session") {
                changes.startedAt = now;
            }
            if (step === "complete_session") {
                if (!current.startedAt) {
                    throw new ActionError(
                        "CONFLICT",
                        "This session has no start time.",
                    );
                }
                changes.endedAt = now;
                changes.overtimeCharge = overtimeAt(
                    { ...current, startedAt: current.startedAt },
                    now,
                ).charge;
            }
            return changes;
        },
        { actorId: actor.actorId, now },
    );
    if (!found) {
        throw new ActionError("NOT_FOUND", notFoundMessage);
    }
}

/** Checks in, starts, completes, cancels, or marks a reservation as a no-show. */
export async function takeReservationStep(
    id: string,
    step: ReservationStep,
    actor: StaffActor,
    now: Date = new Date(),
): Promise<ReservationRead> {
    const reservationId = uuidSchema.parse(id);
    await applyReservationStep(reservationId, step, actor, now);
    return reloadReservation(reservationId);
}

/** Moves a confirmed reservation to another open time slot. */
export async function rescheduleReservation(
    id: string,
    input: RescheduleReservationDTO,
    actor: StaffActor,
    now: Date = new Date(),
): Promise<ReservationRead> {
    const reservationId = uuidSchema.parse(id);
    const { date, startTime } = RescheduleReservationDTO.parse(input);
    const scheduledAt = await requireOpenSlot(
        "scheduled",
        date,
        startTime,
        now,
    );

    try {
        const found = await changeReservationRepo(
            reservationId,
            (current) => {
                if (current.status !== "confirmed") {
                    throw new ActionError(
                        "CONFLICT",
                        "Only a confirmed reservation can be rescheduled.",
                    );
                }
                return { scheduledAt };
            },
            { actorId: actor.actorId, now },
        );
        if (!found) {
            throw new ActionError("NOT_FOUND", notFoundMessage);
        }
    } catch (error) {
        throw toStaffError(error);
    }
    return reloadReservation(reservationId);
}

/** Adds, changes, or takes off an add-on. Quantity 0 takes it off. */
export async function setReservationAddon(
    id: string,
    input: SetReservationAddonDTO,
    actor: StaffActor,
    now: Date = new Date(),
): Promise<ReservationRead> {
    const reservationId = uuidSchema.parse(id);
    const { addonId, quantity } = SetReservationAddonDTO.parse(input);
    const addon = await getAddonById(addonId);
    if (!addon) {
        throw new ActionError("NOT_FOUND", "Add-on not found.");
    }

    const found = await setReservationAddonRepo(
        reservationId,
        { addonId, name: addon.name, quantity, unitPrice: addon.price },
        (current, previousQuantity) => {
            if (quantity > previousQuantity && !addon.isActive) {
                throw new ActionError(
                    "CONFLICT",
                    "This add-on is no longer offered.",
                );
            }
            const problem = addonChangeProblem({
                status: current.status,
                previousQuantity,
                quantity,
                allowsQuantity: addon.allowsQuantity,
            });
            if (problem) {
                throw new ActionError("CONFLICT", problem);
            }
        },
        { actorId: actor.actorId, now },
    );
    if (!found) {
        throw new ActionError("NOT_FOUND", notFoundMessage);
    }
    return reloadReservation(reservationId);
}
