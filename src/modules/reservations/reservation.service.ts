import "server-only";

import {
    ReservationReadDTO,
    reservationCodeSchema,
    uuidSchema,
    type ReservationReadDTO as ReservationRead,
} from "@/schemas";

import {
    getReservationByCodeRepo,
    getReservationByIdRepo,
    listReservationsRepo,
} from "./reservation.repository";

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
