import { z } from "zod";

import {
    decimalMoneySchema,
    paymentMethodSchema,
    timestampSchema,
    uuidSchema,
} from "./shared";

const referenceNoValueSchema = z
    .string({ error: "Reference number must be text." })
    .trim()
    .min(1, { error: "Reference number cannot be empty." })
    .max(120, { error: "Reference number must be 120 characters or fewer." })
    .nullable();

const referenceNoSchema = referenceNoValueSchema.optional();

// CREATE DTO
export const CreatePaymentDTO = z.strictObject(
    {
        reservationId: uuidSchema,
        staffId: uuidSchema,
        method: paymentMethodSchema,
        amount: decimalMoneySchema,
        referenceNo: referenceNoSchema,
        paidAt: timestampSchema,
    },
    { error: "Provide payment details using only the supported fields." },
);

// UPDATE DTO
export const UpdatePaymentDTO = z
    .strictObject(
        {
            method: paymentMethodSchema,
            amount: decimalMoneySchema,
            referenceNo: referenceNoSchema,
            paidAt: timestampSchema,
        },
        { error: "Only editable payment details can be updated." },
    )
    .partial();

// RESPONSE DTO
export const ResponsePaymentDTO = z.object(
    {
        id: uuidSchema,
        reservationId: uuidSchema,
        staffId: uuidSchema,
        method: paymentMethodSchema,
        amount: decimalMoneySchema,
        referenceNo: referenceNoValueSchema,
        paidAt: timestampSchema,
        createdAt: timestampSchema,
        updatedAt: timestampSchema,
    },
    { error: "Payment data is in an invalid format." },
);

export type CreatePaymentDTO = z.infer<typeof CreatePaymentDTO>;
export type UpdatePaymentDTO = z.infer<typeof UpdatePaymentDTO>;
export type ResponsePaymentDTO = z.infer<typeof ResponsePaymentDTO>;
