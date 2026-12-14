import { z } from "zod";

import {
    decimalMoneySchema,
    integerSchema,
    reservationStatusSchema,
    shortTextSchema,
    timestampSchema,
    uuidSchema,
} from "./shared";

const optionalOccasionSchema = z
    .string({ error: "Occasion must be text." })
    .trim()
    .min(1, { error: "Occasion cannot be empty." })
    .max(200, { error: "Occasion must be 200 characters or fewer." })
    .nullable()
    .optional();

const reservationDetailFields = {
    scheduledAt: timestampSchema,
    pax: integerSchema("Number of guests", 1),
    pets: integerSchema("Number of pets", 0),
    occasion: optionalOccasionSchema,
    backdrop: shortTextSchema,
};

// CREATE DTO
export const CreateReservationDTO = z.strictObject(
    {
        customerId: uuidSchema,
        packageId: uuidSchema,
        ...reservationDetailFields,
    },
    { error: "Provide reservation details using only the supported fields." },
);

// UPDATE DTO
export const UpdateReservationDTO = z
    .strictObject(
        {
            ...reservationDetailFields,
            status: reservationStatusSchema,
        },
        { error: "Only editable reservation details can be updated." },
    )
    .partial();

// RESPONSE DTO
export const ResponseReservationDTO = z.object(
    {
        id: uuidSchema,
        code: z
            .string({ error: "Reservation code must be text." })
            .trim()
            .min(1, { error: "Reservation code is required." })
            .max(50, {
                error: "Reservation code must be 50 characters or fewer.",
            }),
        customerId: uuidSchema,
        packageId: uuidSchema,
        ...reservationDetailFields,
        status: reservationStatusSchema,
        packagePrice: decimalMoneySchema,
        sessionMin: integerSchema("Session length", 1),
        overtimeIntervalMin: integerSchema("Overtime interval", 1),
        overtimeRate: decimalMoneySchema,
        startedAt: timestampSchema.nullable(),
        endedAt: timestampSchema.nullable(),
        overtimeCharge: decimalMoneySchema,
        createdAt: timestampSchema,
        updatedAt: timestampSchema,
    },
    { error: "Reservation data is in an invalid format." },
);

export type CreateReservationDTO = z.infer<typeof CreateReservationDTO>;
export type UpdateReservationDTO = z.infer<typeof UpdateReservationDTO>;
export type ResponseReservationDTO = z.infer<typeof ResponseReservationDTO>;
