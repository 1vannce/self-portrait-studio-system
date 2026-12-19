import "server-only";

import { asc, desc, eq, inArray } from "drizzle-orm";

import { getDb, type DatabaseExecutor } from "@/db";
import {
    addons,
    customers,
    packages,
    payments,
    reservationAddons,
    reservations,
} from "@/db/schemas";
import {
    ReservationReadDTO,
    reservationCodeSchema,
    uuidSchema,
    type ReservationReadDTO as ReservationRead,
} from "@/schemas";

type ReservationBaseRow = Omit<ReservationRead, "addOns" | "payments">;

const reservationBaseSelection = {
    id: reservations.id,
    code: reservations.code,
    customerId: reservations.customerId,
    packageId: reservations.packageId,
    scheduledAt: reservations.scheduledAt,
    pax: reservations.pax,
    pets: reservations.pets,
    occasion: reservations.occasion,
    backdrop: reservations.backdrop,
    status: reservations.status,
    packagePrice: reservations.packagePrice,
    sessionMin: reservations.sessionMin,
    overtimeIntervalMin: reservations.overtimeIntervalMin,
    overtimeRate: reservations.overtimeRate,
    startedAt: reservations.startedAt,
    endedAt: reservations.endedAt,
    overtimeCharge: reservations.overtimeCharge,
    createdAt: reservations.createdAt,
    updatedAt: reservations.updatedAt,
    customerName: customers.fullName,
    packageName: packages.name,
};

/**
 * Attaches add-ons and payments to reservation rows using two batched queries,
 * avoiding a query per reservation.
 */
async function loadReservationReads(
    executor: DatabaseExecutor,
    rows: ReservationBaseRow[],
): Promise<ReservationRead[]> {
    if (rows.length === 0) {
        return [];
    }

    const reservationIds = rows.map((row) => row.id);

    const addonRows = await executor
        .select({
            id: reservationAddons.id,
            reservationId: reservationAddons.reservationId,
            addonId: reservationAddons.addonId,
            name: addons.name,
            quantity: reservationAddons.quantity,
            unitPrice: reservationAddons.unitPrice,
            createdAt: reservationAddons.createdAt,
            updatedAt: reservationAddons.updatedAt,
        })
        .from(reservationAddons)
        .innerJoin(addons, eq(reservationAddons.addonId, addons.id))
        .where(inArray(reservationAddons.reservationId, reservationIds))
        .orderBy(asc(reservationAddons.createdAt), asc(reservationAddons.id));

    const paymentRows = await executor
        .select()
        .from(payments)
        .where(inArray(payments.reservationId, reservationIds))
        .orderBy(asc(payments.paidAt), asc(payments.id));

    const addonsByReservation = new Map<string, ReservationRead["addOns"]>();
    for (const addonRow of addonRows) {
        const items = addonsByReservation.get(addonRow.reservationId) ?? [];
        items.push(addonRow);
        addonsByReservation.set(addonRow.reservationId, items);
    }

    const paymentsByReservation = new Map<string, ReservationRead["payments"]>();
    for (const paymentRow of paymentRows) {
        const items = paymentsByReservation.get(paymentRow.reservationId) ?? [];
        items.push(paymentRow);
        paymentsByReservation.set(paymentRow.reservationId, items);
    }

    return rows.map((row) =>
        ReservationReadDTO.parse({
            ...row,
            addOns: addonsByReservation.get(row.id) ?? [],
            payments: paymentsByReservation.get(row.id) ?? [],
        }),
    );
}

export async function listReservationsRepo(): Promise<ReservationRead[]> {
    const db = getDb();
    const rows = await db
        .select(reservationBaseSelection)
        .from(reservations)
        .innerJoin(customers, eq(reservations.customerId, customers.id))
        .innerJoin(packages, eq(reservations.packageId, packages.id))
        .orderBy(desc(reservations.scheduledAt), desc(reservations.id));

    return loadReservationReads(db, rows);
}

export async function getReservationByIdRepo(
    id: string,
): Promise<ReservationRead | null> {
    const reservationId = uuidSchema.parse(id);
    const db = getDb();
    const rows = await db
        .select(reservationBaseSelection)
        .from(reservations)
        .innerJoin(customers, eq(reservations.customerId, customers.id))
        .innerJoin(packages, eq(reservations.packageId, packages.id))
        .where(eq(reservations.id, reservationId))
        .limit(1);

    const records = await loadReservationReads(db, rows);
    return records[0] ?? null;
}

export async function getReservationByCodeRepo(
    code: string,
): Promise<ReservationRead | null> {
    const reservationCode = reservationCodeSchema.parse(code);
    const db = getDb();
    const rows = await db
        .select(reservationBaseSelection)
        .from(reservations)
        .innerJoin(customers, eq(reservations.customerId, customers.id))
        .innerJoin(packages, eq(reservations.packageId, packages.id))
        .where(eq(reservations.code, reservationCode))
        .limit(1);

    const records = await loadReservationReads(db, rows);
    return records[0] ?? null;
}
