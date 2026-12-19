"use server";

import {
    failure,
    handleActionError,
    validationFailure,
    type ActionResult,
} from "@/lib/actions";
import { requireActiveStaff } from "@/lib/auth";
import { uuidSchema, type ReservationReadDTO } from "@/schemas";

import {
    getReservationById,
    listReservations,
} from "./reservation.service";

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
