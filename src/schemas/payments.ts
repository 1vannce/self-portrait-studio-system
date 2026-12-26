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

const reversalReasonSchema = z
    .string({ error: "Enter why this payment is wrong." })
    .trim()
    .min(1, { error: "Enter why this payment is wrong." })
    .max(300, { error: "Reason must be 300 characters or fewer." });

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

// What staff enter. Who recorded it and when come from the server.
export const RecordPaymentDTO = z
    .strictObject(
        {
            reservationId: uuidSchema,
            method: paymentMethodSchema,
            amount: decimalMoneySchema.refine((amount) => Number(amount) > 0, {
                error: "Enter an amount greater than zero.",
            }),
            referenceNo: referenceNoSchema,
            /** The balance staff saw. A different one means another payment got in. */
            expectedBalance: decimalMoneySchema,
        },
        { error: "Provide payment details using only the supported fields." },
    )
    .refine((payment) => payment.method !== "qrph" || payment.referenceNo, {
        error: "Enter the QRPh reference number.",
        path: ["referenceNo"],
    });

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

// What an admin enters to reverse a payment recorded by mistake.
export const ReversePaymentDTO = z.strictObject(
    {
        paymentId: uuidSchema,
        reason: reversalReasonSchema,
    },
    { error: "Provide reversal details using only the supported fields." },
);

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

// READ DTO: a payment and its reversal, or null while the payment counts.
export const PaymentReadDTO = ResponsePaymentDTO.extend({
    reversal: z
        .object({ reason: reversalReasonSchema, reversedAt: timestampSchema })
        .nullable(),
});

export type CreatePaymentDTO = z.infer<typeof CreatePaymentDTO>;
export type RecordPaymentDTO = z.infer<typeof RecordPaymentDTO>;
export type UpdatePaymentDTO = z.infer<typeof UpdatePaymentDTO>;
export type ReversePaymentDTO = z.infer<typeof ReversePaymentDTO>;
export type ResponsePaymentDTO = z.infer<typeof ResponsePaymentDTO>;
export type PaymentReadDTO = z.infer<typeof PaymentReadDTO>;
