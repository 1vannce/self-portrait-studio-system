import { z } from "zod";

import {
    decimalMoneySchema,
    integerSchema,
    timestampSchema,
    uuidSchema,
} from "./shared";

const quantitySchema = integerSchema("Quantity", 1);

// CREATE DTO
export const CreateReservationAddonDTO = z.strictObject(
    {
        reservationId: uuidSchema,
        addonId: uuidSchema,
        quantity: quantitySchema,
    },
    { error: "Provide add-on details using only the supported fields." },
);

// UPDATE DTO
export const UpdateReservationAddonDTO = z
    .strictObject(
        {
            quantity: quantitySchema,
        },
        { error: "Only the add-on quantity can be updated." },
    )
    .partial();

// RESPONSE DTO
export const ResponseReservationAddonDTO = z.object(
    {
        id: uuidSchema,
        reservationId: uuidSchema,
        addonId: uuidSchema,
        quantity: quantitySchema,
        unitPrice: decimalMoneySchema,
        createdAt: timestampSchema,
        updatedAt: timestampSchema,
    },
    { error: "Reservation add-on data is in an invalid format." },
);

export type CreateReservationAddonDTO = z.infer<
    typeof CreateReservationAddonDTO
>;
export type UpdateReservationAddonDTO = z.infer<
    typeof UpdateReservationAddonDTO
>;
export type ResponseReservationAddonDTO = z.infer<
    typeof ResponseReservationAddonDTO
>;
