import { z } from "zod";

import * as schemas from "../schemas";

type StaffSeed = z.infer<typeof schemas.ResponseStaffDTO>;
type CustomerSeed = z.infer<typeof schemas.ResponseCustomerDTO>;
type PackageSeed = Omit<
    z.infer<typeof schemas.ResponsePackageDTO>,
    "price" | "overtimeRate"
> & {
    price: string | null;
    overtimeRate: string;
};
type FixedPackageSeed = PackageSeed & {
    isQuoteOnly: false;
    price: string;
    sessionMin: number;
};
type QuoteOnlyPackageSeed = PackageSeed & {
    isQuoteOnly: true;
    price: null;
    sessionMin: null;
};
type AddonSeed = Omit<z.infer<typeof schemas.ResponseAddonDTO>, "price"> & {
    price: string;
};
type ReservationSeed = Omit<
    z.infer<typeof schemas.ResponseReservationDTO>,
    "packagePrice" | "overtimeRate" | "overtimeCharge"
> & {
    packagePrice: string;
    overtimeRate: string;
    overtimeCharge: string;
};
type ReservationAddonSeed = Omit<
    z.infer<typeof schemas.ResponseReservationAddonDTO>,
    "unitPrice"
> & {
    unitPrice: string;
};
type PaymentSeed = Omit<
    z.infer<typeof schemas.ResponsePaymentDTO>,
    "amount"
> & {
    amount: string;
};
type AuditLogSeed = z.infer<typeof schemas.ResponseAuditLogDTO>;
type BlockedDateSeed = z.infer<typeof schemas.ResponseBlockedDateDTO>;

export type SeedData = {
    staff: StaffSeed[];
    customers: CustomerSeed[];
    packages: PackageSeed[];
    addons: AddonSeed[];
    reservations: ReservationSeed[];
    reservationAddons: ReservationAddonSeed[];
    payments: PaymentSeed[];
    auditLogs: AuditLogSeed[];
    blockedDates: BlockedDateSeed[];
};

const MINUTE_MS = 60 * 1000;
const MANILA_OFFSET_MS = 8 * 60 * MINUTE_MS;

const ID_GROUP = {
    staff: 1,
    customers: 2,
    packages: 3,
    addons: 4,
    reservations: 5,
    reservationAddons: 6,
    payments: 7,
    auditLogs: 8,
    blockedDates: 9,
} as const;

function seedId(group: number, index: number): string {
    return `${String(group).padStart(8, "0")}-0000-4000-8000-${String(index).padStart(12, "0")}`;
}

function addMinutes(date: Date, minutes: number): Date {
    return new Date(date.getTime() + minutes * MINUTE_MS);
}

/**
 * Builds a timestamp for a studio-local (Asia/Manila, UTC+8) calendar date
 * offset from `now`. The studio does not observe daylight saving time.
 */
function manilaAt(now: Date, dayOffset: number, time: string): Date {
    const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
    if (!match) {
        throw new RangeError(`Invalid studio-local time: ${time}`);
    }

    const manilaNow = new Date(now.getTime() + MANILA_OFFSET_MS);
    const utcMillis =
        Date.UTC(
            manilaNow.getUTCFullYear(),
            manilaNow.getUTCMonth(),
            manilaNow.getUTCDate() + dayOffset,
            Number(match[1]),
            Number(match[2]),
        ) - MANILA_OFFSET_MS;

    return new Date(utcMillis);
}

export function buildSeedData(now: Date = new Date()): SeedData {
    const catalogCreatedAt = manilaAt(now, -30, "09:00");
    const inactiveStaffUpdatedAt = manilaAt(now, -4, "16:00");

    const staff: StaffSeed[] = [
        {
            id: seedId(ID_GROUP.staff, 1),
            fullName: "Ava Reyes",
            email: "ava.reyes@ohmediastudio.ph",
            role: "admin",
            isActive: true,
            createdAt: catalogCreatedAt,
            updatedAt: catalogCreatedAt,
        },
        {
            id: seedId(ID_GROUP.staff, 2),
            fullName: "Mika Santos",
            email: "mika.santos@ohmediastudio.ph",
            role: "staff",
            isActive: true,
            createdAt: catalogCreatedAt,
            updatedAt: catalogCreatedAt,
        },
        {
            id: seedId(ID_GROUP.staff, 3),
            fullName: "Jules Cruz",
            email: "jules.cruz@ohmediastudio.ph",
            role: "staff",
            isActive: false,
            createdAt: catalogCreatedAt,
            updatedAt: inactiveStaffUpdatedAt,
        },
    ];

    const customers: CustomerSeed[] = [
        {
            id: seedId(ID_GROUP.customers, 1),
            fullName: "Juan dela Cruz",
            email: "juan.delacruz@example.com",
            mobile: "09171234567",
            createdAt: manilaAt(now, -21, "10:00"),
            updatedAt: manilaAt(now, -21, "10:00"),
        },
        {
            id: seedId(ID_GROUP.customers, 2),
            fullName: "Maria Clara Santos",
            email: "maria.santos@example.com",
            mobile: "09181234568",
            createdAt: manilaAt(now, -18, "11:30"),
            updatedAt: manilaAt(now, -18, "11:30"),
        },
        {
            id: seedId(ID_GROUP.customers, 3),
            fullName: "Andres Bonifacio",
            email: "andres.bonifacio@example.com",
            mobile: "09191234569",
            createdAt: manilaAt(now, -15, "13:00"),
            updatedAt: manilaAt(now, -15, "13:00"),
        },
        {
            id: seedId(ID_GROUP.customers, 4),
            fullName: "Gabriela Silang",
            email: "gabriela.silang@example.com",
            mobile: "09201234570",
            createdAt: manilaAt(now, -12, "14:15"),
            updatedAt: manilaAt(now, -12, "14:15"),
        },
        {
            id: seedId(ID_GROUP.customers, 5),
            fullName: "Elena Reyes",
            email: "elena.reyes@example.com",
            mobile: "09211234571",
            createdAt: manilaAt(now, -10, "09:45"),
            updatedAt: manilaAt(now, -10, "09:45"),
        },
        {
            id: seedId(ID_GROUP.customers, 6),
            fullName: "Miguel Ramos",
            email: "miguel.ramos@example.com",
            mobile: "09221234572",
            createdAt: manilaAt(now, -8, "15:30"),
            updatedAt: manilaAt(now, -8, "15:30"),
        },
    ];

    const soloDuoPackage: FixedPackageSeed = {
        id: seedId(ID_GROUP.packages, 1),
        name: "Solo/Duo",
        inclusions:
            "2 pax included, 1 full-layout print, 1 grid-layout print, 5 soft copies, 1 backdrop color",
        isQuoteOnly: false,
        price: "500.00",
        maxPax: 8,
        includedPax: 2,
        sessionMin: 15,
        selectionMin: 10,
        overtimeIntervalMin: 15,
        overtimeRate: "150.00",
        isActive: true,
        createdAt: catalogCreatedAt,
        updatedAt: catalogCreatedAt,
    };

    const squadPackage: FixedPackageSeed = {
        id: seedId(ID_GROUP.packages, 2),
        name: "Squad",
        inclusions:
            "4 pax included, 2 full-layout prints, 2 grid-layout prints, 10 soft copies, unlimited backdrop colors",
        isQuoteOnly: false,
        price: "1000.00",
        maxPax: 8,
        includedPax: 4,
        sessionMin: 30,
        selectionMin: 20,
        overtimeIntervalMin: 15,
        overtimeRate: "150.00",
        isActive: true,
        createdAt: catalogCreatedAt,
        updatedAt: catalogCreatedAt,
    };

    const customPackage: QuoteOnlyPackageSeed = {
        id: seedId(ID_GROUP.packages, 3),
        name: "Custom Package",
        inclusions:
            "Quote-only session; group size, time, prints, soft copies, and selection window are agreed per client",
        isQuoteOnly: true,
        price: null,
        maxPax: 8,
        includedPax: 1,
        sessionMin: null,
        selectionMin: 30,
        overtimeIntervalMin: 15,
        overtimeRate: "150.00",
        isActive: true,
        createdAt: catalogCreatedAt,
        updatedAt: catalogCreatedAt,
    };

    const packages: PackageSeed[] = [
        soloDuoPackage,
        squadPackage,
        customPackage,
    ];

    const addons: AddonSeed[] = [
        {
            id: seedId(ID_GROUP.addons, 1),
            name: "Extra Person",
            description: "Includes +1 complimentary photo print.",
            price: "150.00",
            unit: "person",
            allowsQuantity: true,
            isActive: true,
            createdAt: catalogCreatedAt,
            updatedAt: catalogCreatedAt,
        },
        {
            id: seedId(ID_GROUP.addons, 2),
            name: "Extra Kid (Ages 6-12)",
            description:
                "Ages 6 to 12 years old (5 years old and below are free).",
            price: "100.00",
            unit: "kid",
            allowsQuantity: true,
            isActive: true,
            createdAt: catalogCreatedAt,
            updatedAt: catalogCreatedAt,
        },
        {
            id: seedId(ID_GROUP.addons, 3),
            name: "Extra Pet",
            description:
                "First 2 pets are free; must be potty-trained or wear diapers.",
            price: "100.00",
            unit: "pet",
            allowsQuantity: true,
            isActive: true,
            createdAt: catalogCreatedAt,
            updatedAt: catalogCreatedAt,
        },
        {
            id: seedId(ID_GROUP.addons, 4),
            name: "Extra Photo Print",
            description: "One additional photo print.",
            price: "40.00",
            unit: "print",
            allowsQuantity: true,
            isActive: true,
            createdAt: catalogCreatedAt,
            updatedAt: catalogCreatedAt,
        },
        {
            id: seedId(ID_GROUP.addons, 5),
            name: "All Session Raw Soft Copies",
            description:
                "Complete set of unedited raw digital files from the session.",
            price: "250.00",
            unit: "session",
            allowsQuantity: false,
            isActive: true,
            createdAt: catalogCreatedAt,
            updatedAt: catalogCreatedAt,
        },
        {
            id: seedId(ID_GROUP.addons, 6),
            name: "Advance Photo Edit",
            description: "Delivered within 3 working days via email.",
            price: "100.00",
            unit: "photo",
            allowsQuantity: true,
            isActive: true,
            createdAt: catalogCreatedAt,
            updatedAt: catalogCreatedAt,
        },
        {
            id: seedId(ID_GROUP.addons, 7),
            name: "Physical Flash Drive (USB)",
            description: "On-site physical storage delivery.",
            price: "250.00",
            unit: "unit",
            allowsQuantity: true,
            isActive: true,
            createdAt: catalogCreatedAt,
            updatedAt: catalogCreatedAt,
        },
    ];

    const completedOneScheduledAt = manilaAt(now, -8, "10:00");
    const completedOneStartedAt = addMinutes(completedOneScheduledAt, 0);
    const completedOneEndedAt = addMinutes(completedOneScheduledAt, 15);

    const completedTwoScheduledAt = manilaAt(now, -6, "14:00");
    const completedTwoStartedAt = addMinutes(completedTwoScheduledAt, 0);
    const completedTwoEndedAt = addMinutes(completedTwoScheduledAt, 45);

    const cancelledScheduledAt = manilaAt(now, -2, "15:00");

    const noShowScheduledAt = manilaAt(now, -3, "11:00");

    const completedThreeScheduledAt = manilaAt(now, -1, "10:00");
    const completedThreeStartedAt = addMinutes(completedThreeScheduledAt, 0);
    const completedThreeEndedAt = addMinutes(completedThreeScheduledAt, 15);

    const confirmedScheduledAt = manilaAt(now, 2, "10:00");

    // An hour after the in-session reservation starts, so their one-hour
    // holds do not overlap (reservations_no_overlapping_holds).
    const checkedInScheduledAt = addMinutes(now, 60);
    const checkedInUpdatedAt = addMinutes(now, -2);

    const inSessionStartedAt = addMinutes(now, -5);

    const reservations: ReservationSeed[] = [
        {
            id: seedId(ID_GROUP.reservations, 1),
            code: "RES-0001",
            customerId: seedId(ID_GROUP.customers, 1),
            packageId: soloDuoPackage.id,
            scheduledAt: completedOneScheduledAt,
            pax: 2,
            pets: 0,
            occasion: "Anniversary",
            backdrop: "brown",
            status: "completed",
            packagePrice: soloDuoPackage.price,
            sessionMin: soloDuoPackage.sessionMin,
            overtimeIntervalMin: soloDuoPackage.overtimeIntervalMin,
            overtimeRate: soloDuoPackage.overtimeRate,
            startedAt: completedOneStartedAt,
            endedAt: completedOneEndedAt,
            overtimeCharge: "0.00",
            createdAt: manilaAt(now, -10, "11:00"),
            updatedAt: completedOneEndedAt,
        },
        {
            id: seedId(ID_GROUP.reservations, 2),
            code: "RES-0002",
            customerId: seedId(ID_GROUP.customers, 2),
            packageId: squadPackage.id,
            scheduledAt: completedTwoScheduledAt,
            pax: 6,
            pets: 1,
            occasion: "Birthday",
            backdrop: "white",
            status: "completed",
            packagePrice: squadPackage.price,
            sessionMin: squadPackage.sessionMin,
            overtimeIntervalMin: squadPackage.overtimeIntervalMin,
            overtimeRate: squadPackage.overtimeRate,
            startedAt: completedTwoStartedAt,
            endedAt: completedTwoEndedAt,
            overtimeCharge: "150.00",
            createdAt: manilaAt(now, -8, "09:30"),
            updatedAt: completedTwoEndedAt,
        },
        {
            id: seedId(ID_GROUP.reservations, 3),
            code: "RES-0003",
            customerId: seedId(ID_GROUP.customers, 3),
            packageId: soloDuoPackage.id,
            scheduledAt: cancelledScheduledAt,
            pax: 2,
            pets: 0,
            occasion: null,
            backdrop: "black",
            status: "cancelled",
            packagePrice: soloDuoPackage.price,
            sessionMin: soloDuoPackage.sessionMin,
            overtimeIntervalMin: soloDuoPackage.overtimeIntervalMin,
            overtimeRate: soloDuoPackage.overtimeRate,
            startedAt: null,
            endedAt: null,
            overtimeCharge: "0.00",
            createdAt: manilaAt(now, -5, "13:00"),
            updatedAt: manilaAt(now, -1, "09:00"),
        },
        {
            id: seedId(ID_GROUP.reservations, 4),
            code: "RES-0004",
            customerId: seedId(ID_GROUP.customers, 4),
            packageId: squadPackage.id,
            scheduledAt: noShowScheduledAt,
            pax: 4,
            pets: 2,
            occasion: "Family Portrait",
            backdrop: "gray",
            status: "no_show",
            packagePrice: squadPackage.price,
            sessionMin: squadPackage.sessionMin,
            overtimeIntervalMin: squadPackage.overtimeIntervalMin,
            overtimeRate: squadPackage.overtimeRate,
            startedAt: null,
            endedAt: null,
            overtimeCharge: "0.00",
            createdAt: manilaAt(now, -4, "16:00"),
            updatedAt: manilaAt(now, -3, "18:00"),
        },
        {
            id: seedId(ID_GROUP.reservations, 5),
            code: "RES-0005",
            customerId: seedId(ID_GROUP.customers, 5),
            packageId: soloDuoPackage.id,
            scheduledAt: completedThreeScheduledAt,
            pax: 2,
            pets: 1,
            occasion: "Graduation",
            backdrop: "brown",
            status: "completed",
            packagePrice: soloDuoPackage.price,
            sessionMin: soloDuoPackage.sessionMin,
            overtimeIntervalMin: soloDuoPackage.overtimeIntervalMin,
            overtimeRate: soloDuoPackage.overtimeRate,
            startedAt: completedThreeStartedAt,
            endedAt: completedThreeEndedAt,
            overtimeCharge: "0.00",
            createdAt: manilaAt(now, -3, "12:00"),
            updatedAt: completedThreeEndedAt,
        },
        {
            id: seedId(ID_GROUP.reservations, 6),
            code: "RES-0006",
            customerId: seedId(ID_GROUP.customers, 6),
            packageId: squadPackage.id,
            scheduledAt: confirmedScheduledAt,
            pax: 4,
            pets: 0,
            occasion: "Team Outing",
            backdrop: "white",
            status: "confirmed",
            packagePrice: squadPackage.price,
            sessionMin: squadPackage.sessionMin,
            overtimeIntervalMin: squadPackage.overtimeIntervalMin,
            overtimeRate: squadPackage.overtimeRate,
            startedAt: null,
            endedAt: null,
            overtimeCharge: "0.00",
            createdAt: manilaAt(now, -1, "09:00"),
            updatedAt: manilaAt(now, -1, "09:00"),
        },
        {
            id: seedId(ID_GROUP.reservations, 7),
            code: "RES-0007",
            customerId: seedId(ID_GROUP.customers, 2),
            packageId: soloDuoPackage.id,
            scheduledAt: checkedInScheduledAt,
            pax: 2,
            pets: 0,
            occasion: "Couple Shoot",
            backdrop: "gray",
            status: "checked_in",
            packagePrice: soloDuoPackage.price,
            sessionMin: soloDuoPackage.sessionMin,
            overtimeIntervalMin: soloDuoPackage.overtimeIntervalMin,
            overtimeRate: soloDuoPackage.overtimeRate,
            startedAt: null,
            endedAt: null,
            overtimeCharge: "0.00",
            createdAt: manilaAt(now, -1, "14:00"),
            updatedAt: checkedInUpdatedAt,
        },
        {
            id: seedId(ID_GROUP.reservations, 8),
            code: "RES-0008",
            customerId: seedId(ID_GROUP.customers, 4),
            packageId: soloDuoPackage.id,
            scheduledAt: inSessionStartedAt,
            pax: 2,
            pets: 0,
            occasion: null,
            backdrop: "black",
            status: "in_session",
            packagePrice: soloDuoPackage.price,
            sessionMin: soloDuoPackage.sessionMin,
            overtimeIntervalMin: soloDuoPackage.overtimeIntervalMin,
            overtimeRate: soloDuoPackage.overtimeRate,
            startedAt: inSessionStartedAt,
            endedAt: null,
            overtimeCharge: "0.00",
            createdAt: manilaAt(now, -1, "15:30"),
            updatedAt: inSessionStartedAt,
        },
    ];

    const reservationAddons: ReservationAddonSeed[] = [
        {
            id: seedId(ID_GROUP.reservationAddons, 1),
            reservationId: reservations[0].id,
            addonId: addons[3].id,
            quantity: 2,
            unitPrice: addons[3].price,
            createdAt: reservations[0].createdAt,
            updatedAt: reservations[0].createdAt,
        },
        {
            id: seedId(ID_GROUP.reservationAddons, 2),
            reservationId: reservations[1].id,
            addonId: addons[0].id,
            quantity: 2,
            unitPrice: addons[0].price,
            createdAt: reservations[1].createdAt,
            updatedAt: reservations[1].createdAt,
        },
        {
            id: seedId(ID_GROUP.reservationAddons, 3),
            reservationId: reservations[1].id,
            addonId: addons[3].id,
            quantity: 3,
            unitPrice: addons[3].price,
            createdAt: reservations[1].createdAt,
            updatedAt: reservations[1].createdAt,
        },
        {
            id: seedId(ID_GROUP.reservationAddons, 4),
            reservationId: reservations[1].id,
            addonId: addons[6].id,
            quantity: 1,
            unitPrice: addons[6].price,
            createdAt: reservations[1].createdAt,
            updatedAt: reservations[1].createdAt,
        },
        {
            id: seedId(ID_GROUP.reservationAddons, 5),
            reservationId: reservations[4].id,
            addonId: addons[4].id,
            quantity: 1,
            unitPrice: addons[4].price,
            createdAt: reservations[4].createdAt,
            updatedAt: reservations[4].createdAt,
        },
        {
            id: seedId(ID_GROUP.reservationAddons, 6),
            reservationId: reservations[5].id,
            addonId: addons[3].id,
            quantity: 1,
            unitPrice: addons[3].price,
            createdAt: reservations[5].createdAt,
            updatedAt: reservations[5].createdAt,
        },
        {
            id: seedId(ID_GROUP.reservationAddons, 7),
            reservationId: reservations[7].id,
            addonId: addons[4].id,
            quantity: 1,
            unitPrice: addons[4].price,
            createdAt: reservations[7].createdAt,
            updatedAt: reservations[7].createdAt,
        },
    ];

    const payments: PaymentSeed[] = [
        {
            id: seedId(ID_GROUP.payments, 1),
            reservationId: reservations[0].id,
            staffId: staff[0].id,
            method: "cash",
            amount: "580.00",
            referenceNo: null,
            paidAt: addMinutes(reservations[0].endedAt!, 5),
            createdAt: addMinutes(reservations[0].endedAt!, 5),
            updatedAt: addMinutes(reservations[0].endedAt!, 5),
        },
        {
            id: seedId(ID_GROUP.payments, 2),
            reservationId: reservations[1].id,
            staffId: staff[1].id,
            method: "qrph",
            amount: "1000.00",
            referenceNo: "QRPH-20261207-0001",
            paidAt: addMinutes(reservations[1].endedAt!, 2),
            createdAt: addMinutes(reservations[1].endedAt!, 2),
            updatedAt: addMinutes(reservations[1].endedAt!, 2),
        },
        {
            id: seedId(ID_GROUP.payments, 3),
            reservationId: reservations[1].id,
            staffId: staff[1].id,
            method: "cash",
            amount: "820.00",
            referenceNo: null,
            paidAt: addMinutes(reservations[1].endedAt!, 10),
            createdAt: addMinutes(reservations[1].endedAt!, 10),
            updatedAt: addMinutes(reservations[1].endedAt!, 10),
        },
        {
            id: seedId(ID_GROUP.payments, 4),
            reservationId: reservations[4].id,
            staffId: staff[0].id,
            method: "cash",
            amount: "300.00",
            referenceNo: null,
            paidAt: addMinutes(reservations[4].endedAt!, 5),
            createdAt: addMinutes(reservations[4].endedAt!, 5),
            updatedAt: addMinutes(reservations[4].endedAt!, 5),
        },
    ];

    const auditLogs: AuditLogSeed[] = [
        {
            id: seedId(ID_GROUP.auditLogs, 1),
            staffId: staff[0].id,
            action: "create",
            tableName: "packages",
            recordId: soloDuoPackage.id,
            oldValues: null,
            newValues: {
                name: soloDuoPackage.name,
                price: soloDuoPackage.price,
                sessionMin: soloDuoPackage.sessionMin,
            },
            ipAddress: "192.168.1.10",
            createdAt: catalogCreatedAt,
        },
        {
            id: seedId(ID_GROUP.auditLogs, 2),
            staffId: staff[0].id,
            action: "create",
            tableName: "addons",
            recordId: addons[0].id,
            oldValues: null,
            newValues: {
                name: addons[0].name,
                price: addons[0].price,
                unit: addons[0].unit,
            },
            ipAddress: "192.168.1.10",
            createdAt: catalogCreatedAt,
        },
        {
            id: seedId(ID_GROUP.auditLogs, 3),
            staffId: staff[0].id,
            action: "create",
            tableName: "customers",
            recordId: customers[0].id,
            oldValues: null,
            newValues: {
                fullName: customers[0].fullName,
                email: customers[0].email,
                mobile: customers[0].mobile,
            },
            ipAddress: "192.168.1.10",
            createdAt: customers[0].createdAt,
        },
        {
            id: seedId(ID_GROUP.auditLogs, 4),
            staffId: staff[1].id,
            action: "update",
            tableName: "reservations",
            recordId: reservations[1].id,
            oldValues: { status: "in_session" },
            newValues: { status: "completed" },
            ipAddress: "192.168.1.11",
            createdAt: reservations[1].updatedAt,
        },
        {
            id: seedId(ID_GROUP.auditLogs, 5),
            staffId: staff[0].id,
            action: "deactivate",
            tableName: "staff",
            recordId: staff[2].id,
            oldValues: { isActive: true },
            newValues: { isActive: false },
            ipAddress: "192.168.1.10",
            createdAt: inactiveStaffUpdatedAt,
        },
        {
            id: seedId(ID_GROUP.auditLogs, 6),
            staffId: staff[1].id,
            action: "login",
            tableName: "staff",
            recordId: staff[1].id,
            oldValues: null,
            newValues: null,
            ipAddress: "192.168.1.11",
            createdAt: manilaAt(now, -1, "08:00"),
        },
        {
            id: seedId(ID_GROUP.auditLogs, 7),
            staffId: null,
            action: "login_failed",
            tableName: "staff",
            recordId: null,
            oldValues: null,
            newValues: null,
            ipAddress: "203.0.113.42",
            createdAt: manilaAt(now, -1, "08:03"),
        },
        {
            id: seedId(ID_GROUP.auditLogs, 8),
            staffId: staff[1].id,
            action: "logout",
            tableName: "staff",
            recordId: staff[1].id,
            oldValues: null,
            newValues: null,
            ipAddress: "192.168.1.11",
            createdAt: manilaAt(now, -1, "17:30"),
        },
    ];

    // Blocked dates: public holidays and dates the studio closes.
    const blockedDates: BlockedDateSeed[] = [
        ["2026-12-25", "Christmas Day"],
        ["2026-12-30", "Rizal Day"],
        ["2026-12-31", "Last day of the year"],
        ["2027-01-01", "New Year's Day"],
    ].map(([date, reason], index) => ({
        id: seedId(ID_GROUP.blockedDates, index + 1),
        date,
        reason,
        createdAt: catalogCreatedAt,
        updatedAt: catalogCreatedAt,
    }));

    return {
        staff,
        customers,
        packages,
        addons,
        reservations,
        reservationAddons,
        payments,
        auditLogs,
        blockedDates,
    };
}

function formatIssues(issues: z.core.$ZodIssue[]): string {
    return issues
        .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
        .join("; ");
}

/**
 * Validates every seed row against the response DTOs in `src/schemas` before
 * the runner touches the database.
 */
export function validateSeedData(data: SeedData): void {
    const checks: Array<[string, z.ZodType, unknown[]]> = [
        ["staff", schemas.ResponseStaffDTO, data.staff],
        ["customers", schemas.ResponseCustomerDTO, data.customers],
        ["packages", schemas.ResponsePackageDTO, data.packages],
        ["addons", schemas.ResponseAddonDTO, data.addons],
        ["reservations", schemas.ResponseReservationDTO, data.reservations],
        [
            "reservationAddons",
            schemas.ResponseReservationAddonDTO,
            data.reservationAddons,
        ],
        ["payments", schemas.ResponsePaymentDTO, data.payments],
        ["auditLogs", schemas.ResponseAuditLogDTO, data.auditLogs],
        ["blockedDates", schemas.ResponseBlockedDateDTO, data.blockedDates],
    ];

    for (const [name, schema, rows] of checks) {
        const result = schema.array().safeParse(rows);
        if (!result.success) {
            throw new Error(
                `Invalid seed data for ${name}: ${formatIssues(result.error.issues)}`,
            );
        }
    }
}
