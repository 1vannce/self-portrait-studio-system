import "server-only";

import {
    and,
    asc,
    desc,
    eq,
    getTableColumns,
    gte,
    inArray,
    lt,
    notInArray,
    sql,
} from "drizzle-orm";

import { getDb, type DatabaseExecutor, type DbTransaction } from "@/db";
import {
    addons,
    customers,
    packages,
    paymentReversals,
    payments,
    RELEASED_RESERVATION_STATUSES,
    reservationAddons,
    reservations,
} from "@/db/schemas";
import {
    ReservationReadDTO,
    reservationCodeSchema,
    uuidSchema,
    type ReservationReadDTO as ReservationRead,
} from "@/schemas";
import { insertAuditLogRepo } from "../audit-log/audit-log.repository";
import type {
    BookingPlan,
    BookingReservationPlan,
} from "../booking/booking.repository";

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
        .select({
            ...getTableColumns(payments),
            // Null when the payment has no reversal.
            reversal: {
                reason: paymentReversals.reason,
                reversedAt: paymentReversals.reversedAt,
            },
        })
        .from(payments)
        .leftJoin(
            paymentReversals,
            eq(paymentReversals.paymentId, payments.id),
        )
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

/** Every reservation, or only those starting from `from` up to, not including, `to`. */
export async function listReservationsRepo(range?: {
    from: Date;
    to: Date;
}): Promise<ReservationRead[]> {
    const db = getDb();
    let inRange;
    if (range) {
        inRange = and(
            gte(reservations.scheduledAt, range.from),
            lt(reservations.scheduledAt, range.to),
        );
    }

    const rows = await db
        .select(reservationBaseSelection)
        .from(reservations)
        .innerJoin(customers, eq(reservations.customerId, customers.id))
        .innerJoin(packages, eq(reservations.packageId, packages.id))
        .where(inRange)
        .orderBy(desc(reservations.scheduledAt), desc(reservations.id));

    return loadReservationReads(db, rows);
}

export type HeldReservation = Pick<
    ReservationRow,
    "id" | "customerId" | "scheduledAt" | "status"
>;

/**
 * Reservations starting from `from` up to, not including, `to`, earliest
 * first, without cancelled ones and no-shows.
 */
export async function listHeldReservationsRepo(
    from: Date,
    to: Date,
): Promise<HeldReservation[]> {
    return getDb()
        .select({
            id: reservations.id,
            customerId: reservations.customerId,
            scheduledAt: reservations.scheduledAt,
            status: reservations.status,
        })
        .from(reservations)
        .where(
            and(
                gte(reservations.scheduledAt, from),
                lt(reservations.scheduledAt, to),
                notInArray(reservations.status, [
                    ...RELEASED_RESERVATION_STATUSES,
                ]),
            ),
        )
        .orderBy(asc(reservations.scheduledAt), asc(reservations.id));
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

export type StaffMutationContext = { actorId: string; now: Date };

export type StaffCustomer = {
    fullName: string;
    email: string;
    mobile: string | null;
};

export type StaffReservationPlan = {
    customer: StaffCustomer;
    kind: "walk_in" | "scheduled";
    status: "confirmed" | "checked_in";
    reservation: BookingReservationPlan;
    addons: BookingPlan["addons"];
};

/** The mobile number is already saved for a customer with another name. */
export class MobileBelongsToAnotherError extends Error {
    constructor(readonly fullName: string) {
        super("The mobile number belongs to another customer.");
    }
}

function sameName(left: string, right: string): boolean {
    return left.trim().toLowerCase() === right.trim().toLowerCase();
}

/**
 * The customer with this mobile number, or with this name and email. Contact
 * details staff just confirmed replace older ones. Creates the customer when
 * neither matches.
 */
async function findOrCreateCustomer(
    tx: DbTransaction,
    input: StaffCustomer,
    context: StaffMutationContext,
): Promise<string> {
    let existing: typeof customers.$inferSelect | undefined;
    if (input.mobile !== null) {
        [existing] = await tx
            .select()
            .from(customers)
            .where(eq(customers.mobile, input.mobile))
            .limit(1);
        if (existing && !sameName(existing.fullName, input.fullName)) {
            throw new MobileBelongsToAnotherError(existing.fullName);
        }
    }
    if (!existing) {
        [existing] = await tx
            .select()
            .from(customers)
            .where(
                and(
                    sql`lower(${customers.email}) = lower(${input.email})`,
                    sql`lower(${customers.fullName}) = lower(${input.fullName})`,
                ),
            )
            .orderBy(asc(customers.createdAt))
            .limit(1);
    }

    if (!existing) {
        const [created] = await tx
            .insert(customers)
            .values(input)
            .returning({ id: customers.id });
        await insertAuditLogRepo(
            {
                staffId: context.actorId,
                action: "create",
                tableName: "customers",
                recordId: created.id,
                oldValues: null,
                // Contact details are not written to the audit log.
                newValues: { source: "front_desk" },
            },
            tx,
        );
        return created.id;
    }

    const changes: Partial<StaffCustomer> = {};
    if (existing.email.toLowerCase() !== input.email.toLowerCase()) {
        changes.email = input.email;
    }
    if (input.mobile !== null && existing.mobile !== input.mobile) {
        changes.mobile = input.mobile;
    }
    const changedFields = Object.keys(changes);
    if (changedFields.length > 0) {
        await tx
            .update(customers)
            .set({ ...changes, updatedAt: context.now })
            .where(eq(customers.id, existing.id));
        await insertAuditLogRepo(
            {
                staffId: context.actorId,
                action: "update",
                tableName: "customers",
                recordId: existing.id,
                oldValues: null,
                newValues: { changedFields },
            },
            tx,
        );
    }
    return existing.id;
}

/**
 * Saves a reservation taken at the front desk with its customer, add-ons, and
 * audit logs in one transaction. A taken time slot fails the insert through
 * `reservations_no_overlapping_holds` and saves nothing.
 */
export async function insertStaffReservationRepo(
    plan: StaffReservationPlan,
    context: StaffMutationContext,
): Promise<string> {
    return getDb().transaction(async (tx) => {
        const customerId = await findOrCreateCustomer(
            tx,
            plan.customer,
            context,
        );
        const [created] = await tx
            .insert(reservations)
            .values({ ...plan.reservation, customerId, status: plan.status })
            .returning({ id: reservations.id });

        if (plan.addons.length > 0) {
            await tx.insert(reservationAddons).values(
                plan.addons.map((addon) => ({
                    ...addon,
                    reservationId: created.id,
                })),
            );
        }

        await insertAuditLogRepo(
            {
                staffId: context.actorId,
                action: "create",
                tableName: "reservations",
                recordId: created.id,
                oldValues: null,
                newValues: {
                    code: plan.reservation.code,
                    customerId,
                    packageId: plan.reservation.packageId,
                    scheduledAt: plan.reservation.scheduledAt.toISOString(),
                    status: plan.status,
                    source: plan.kind,
                    addons: plan.addons,
                },
            },
            tx,
        );
        return created.id;
    });
}

type ReservationRow = typeof reservations.$inferSelect;

export type ReservationChanges = Partial<
    Pick<
        ReservationRow,
        "status" | "scheduledAt" | "startedAt" | "endedAt" | "overtimeCharge"
    >
>;

/** Reads a reservation and keeps anyone else from changing it until `tx` ends. */
export async function lockReservationRepo(
    tx: DbTransaction,
    id: string,
): Promise<ReservationRow | null> {
    const [row] = await tx
        .select()
        .from(reservations)
        .where(eq(reservations.id, id))
        .for("update");
    return row ?? null;
}

function toAuditValue(value: unknown): unknown {
    if (value instanceof Date) {
        return value.toISOString();
    }
    return value;
}

/**
 * Changes a reservation based on its current state. `decide` gets the locked
 * row and returns the new values, or throws to leave it unchanged. Returns
 * false when the reservation does not exist. A null `actorId` records the
 * system as the actor.
 */
export async function changeReservationRepo(
    id: string,
    decide: (current: ReservationRow) => ReservationChanges,
    context: { actorId: string | null; now: Date },
): Promise<boolean> {
    return getDb().transaction(async (tx) => {
        const current = await lockReservationRepo(tx, id);
        if (!current) {
            return false;
        }

        const changes = decide(current);
        await tx
            .update(reservations)
            .set({ ...changes, updatedAt: context.now })
            .where(eq(reservations.id, id));

        const oldValues: Record<string, unknown> = { code: current.code };
        const newValues: Record<string, unknown> = { code: current.code };
        for (const [field, value] of Object.entries(changes)) {
            oldValues[field] = toAuditValue(
                current[field as keyof ReservationChanges],
            );
            newValues[field] = toAuditValue(value);
        }
        await insertAuditLogRepo(
            {
                staffId: context.actorId,
                action: "update",
                tableName: "reservations",
                recordId: id,
                oldValues,
                newValues,
            },
            tx,
        );
        return true;
    });
}

/**
 * Sets how many of an add-on a reservation has; 0 takes it off. `check` gets
 * the locked reservation and the current quantity, and throws to refuse. An
 * add-on already on the reservation keeps its price snapshot.
 */
export async function setReservationAddonRepo(
    id: string,
    line: { addonId: string; name: string; quantity: number; unitPrice: string },
    check: (current: ReservationRow, previousQuantity: number) => void,
    context: StaffMutationContext,
): Promise<boolean> {
    return getDb().transaction(async (tx) => {
        const current = await lockReservationRepo(tx, id);
        if (!current) {
            return false;
        }

        const [existing] = await tx
            .select()
            .from(reservationAddons)
            .where(
                and(
                    eq(reservationAddons.reservationId, id),
                    eq(reservationAddons.addonId, line.addonId),
                ),
            )
            .limit(1);
        const previousQuantity = existing?.quantity ?? 0;
        check(current, previousQuantity);
        if (previousQuantity === line.quantity) {
            return true;
        }

        if (!existing) {
            await tx.insert(reservationAddons).values({
                reservationId: id,
                addonId: line.addonId,
                quantity: line.quantity,
                unitPrice: line.unitPrice,
            });
        } else if (line.quantity === 0) {
            await tx
                .delete(reservationAddons)
                .where(eq(reservationAddons.id, existing.id));
        } else {
            await tx
                .update(reservationAddons)
                .set({ quantity: line.quantity, updatedAt: context.now })
                .where(eq(reservationAddons.id, existing.id));
        }

        await insertAuditLogRepo(
            {
                staffId: context.actorId,
                action: "update",
                tableName: "reservation_addons",
                recordId: id,
                oldValues: {
                    code: current.code,
                    addon: line.name,
                    quantity: previousQuantity,
                },
                newValues: {
                    code: current.code,
                    addon: line.name,
                    quantity: line.quantity,
                    unitPrice: existing?.unitPrice ?? line.unitPrice,
                },
            },
            tx,
        );
        return true;
    });
}
