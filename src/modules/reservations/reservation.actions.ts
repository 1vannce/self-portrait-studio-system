"use server";

import { z } from "zod";

import {
    failure,
    handleActionError,
    validationFailure,
    type ActionResult,
} from "@/lib/actions";
import { requireActiveStaff } from "@/lib/auth";
import type { DayAvailability } from "@/db/studio-schedule";
import { getActiveAddons } from "@/modules/addon/addon.service";
import { getActivePackages } from "@/modules/package/package.service";
import {
    CreateStaffReservationDTO,
    RescheduleReservationDTO,
    SetReservationAddonDTO,
    studioDateSchema,
    uuidSchema,
    type ReservationReadDTO,
    type ResponseAddonDTO,
    type ResponsePackageDTO,
} from "@/schemas";

import { RESERVATION_STEPS, type ReservationStep } from "./reservation.rules";
import {
    createStaffReservation,
    getReservationById,
    getStaffStartTimes,
    listReservations,
    listTodayReservations,
    rescheduleReservation,
    setReservationAddon,
    takeReservationStep,
} from "./reservation.service";

const stepSchema = z.enum(RESERVATION_STEPS, {
    error: "Choose a valid reservation step.",
});
const kindSchema = CreateStaffReservationDTO.shape.kind;

export type BookingOptions = {
    packages: ResponsePackageDTO[];
    addons: ResponseAddonDTO[];
};

export async function getReservationsAction(): Promise<
    ActionResult<ReservationReadDTO[]>
> {
    try {
        await requireActiveStaff();

        const reservations = await listReservations();
        return { success: true, data: reservations };
    } catch (error) {
        return handleActionError(error, {
            fallbackMessage: "Unable to load reservations. Please try again.",
        });
    }
}

export async function getReservationByIdAction(
    id: string,
): Promise<ActionResult<ReservationReadDTO>> {
    try {
        await requireActiveStaff();

        const parsedId = uuidSchema.safeParse(id);
        if (!parsedId.success) {
            return validationFailure(parsedId.error);
        }

        const reservation = await getReservationById(parsedId.data);
        if (!reservation) {
            return failure("NOT_FOUND", "Reservation not found.");
        }

        return { success: true, data: reservation };
    } catch (error) {
        return handleActionError(error, {
            fallbackMessage: "Unable to load the reservation. Please try again.",
        });
    }
}

export async function getTodayReservationsAction(): Promise<
    ActionResult<ReservationReadDTO[]>
> {
    try {
        await requireActiveStaff();
        return { success: true, data: await listTodayReservations() };
    } catch (error) {
        return handleActionError(error, {
            fallbackMessage:
                "Unable to load today's reservations. Please try again.",
        });
    }
}

/** Active packages and add-ons for the front desk forms. */
export async function getBookingOptionsAction(): Promise<
    ActionResult<BookingOptions>
> {
    try {
        await requireActiveStaff();
        const [packages, addons] = await Promise.all([
            getActivePackages(),
            getActiveAddons(),
        ]);
        return {
            success: true,
            data: {
                packages: packages.filter((item) => !item.isQuoteOnly),
                addons,
            },
        };
    } catch (error) {
        return handleActionError(error, {
            fallbackMessage: "Unable to load packages. Please try again.",
        });
    }
}

export async function getStartTimesAction(
    kind: CreateStaffReservationDTO["kind"],
    date: string,
): Promise<ActionResult<DayAvailability>> {
    try {
        await requireActiveStaff();
        const parsedKind = kindSchema.safeParse(kind);
        if (!parsedKind.success) {
            return validationFailure(parsedKind.error);
        }
        const parsedDate = studioDateSchema.safeParse(date);
        if (!parsedDate.success) {
            return validationFailure(parsedDate.error);
        }
        return {
            success: true,
            data: await getStaffStartTimes(parsedKind.data, parsedDate.data),
        };
    } catch (error) {
        return handleActionError(error, {
            fallbackMessage: "Unable to load start times. Please try again.",
        });
    }
}

export async function createStaffReservationAction(
    input: CreateStaffReservationDTO,
): Promise<ActionResult<ReservationReadDTO>> {
    try {
        const actor = await requireActiveStaff();
        const parsed = CreateStaffReservationDTO.safeParse(input);
        if (!parsed.success) {
            return validationFailure(parsed.error);
        }
        const created = await createStaffReservation(parsed.data, {
            actorId: actor.id,
        });
        return { success: true, data: created };
    } catch (error) {
        return handleActionError(error, {
            fallbackMessage:
                "Unable to create the reservation. Please try again.",
            conflict: {
                field: "mobile",
                message: "A customer with this mobile number already exists.",
            },
        });
    }
}

export async function takeReservationStepAction(
    id: string,
    step: ReservationStep,
): Promise<ActionResult<ReservationReadDTO>> {
    try {
        const actor = await requireActiveStaff();
        const parsedId = uuidSchema.safeParse(id);
        if (!parsedId.success) {
            return validationFailure(parsedId.error);
        }
        const parsedStep = stepSchema.safeParse(step);
        if (!parsedStep.success) {
            return validationFailure(parsedStep.error);
        }
        const updated = await takeReservationStep(
            parsedId.data,
            parsedStep.data,
            { actorId: actor.id },
        );
        return { success: true, data: updated };
    } catch (error) {
        return handleActionError(error, {
            fallbackMessage:
                "Unable to update the reservation. Please try again.",
        });
    }
}

export async function rescheduleReservationAction(
    id: string,
    input: RescheduleReservationDTO,
): Promise<ActionResult<ReservationReadDTO>> {
    try {
        const actor = await requireActiveStaff();
        const parsedId = uuidSchema.safeParse(id);
        if (!parsedId.success) {
            return validationFailure(parsedId.error);
        }
        const parsed = RescheduleReservationDTO.safeParse(input);
        if (!parsed.success) {
            return validationFailure(parsed.error);
        }
        const updated = await rescheduleReservation(parsedId.data, parsed.data, {
            actorId: actor.id,
        });
        return { success: true, data: updated };
    } catch (error) {
        return handleActionError(error, {
            fallbackMessage:
                "Unable to reschedule the reservation. Please try again.",
        });
    }
}

export async function setReservationAddonAction(
    id: string,
    input: SetReservationAddonDTO,
): Promise<ActionResult<ReservationReadDTO>> {
    try {
        const actor = await requireActiveStaff();
        const parsedId = uuidSchema.safeParse(id);
        if (!parsedId.success) {
            return validationFailure(parsedId.error);
        }
        const parsed = SetReservationAddonDTO.safeParse(input);
        if (!parsed.success) {
            return validationFailure(parsed.error);
        }
        const updated = await setReservationAddon(parsedId.data, parsed.data, {
            actorId: actor.id,
        });
        return { success: true, data: updated };
    } catch (error) {
        return handleActionError(error, {
            fallbackMessage: "Unable to update the add-on. Please try again.",
        });
    }
}
