import { z } from "zod";

import {
    emailSchema,
    nameSchema,
    phoneSchema,
    timestampSchema,
    uuidSchema,
} from "./shared";

const customerFields = {
    fullName: nameSchema,
    email: emailSchema,
    mobile: phoneSchema,
};

// CREATE DTO — mobile is optional because Messenger bookings collect email only.
export const CreateCustomerDTO = z.strictObject(
    {
        ...customerFields,
        mobile: phoneSchema.optional(),
    },
    {
        error: "Provide customer details using only the supported fields.",
    },
);

// UPDATE DTO
export const UpdateCustomerDTO = z
    .strictObject(
        {
            ...customerFields,
            mobile: phoneSchema.nullable(),
        },
        {
            error: "Only editable customer details can be updated.",
        },
    )
    .partial();

// RESPONSE DTO
export const ResponseCustomerDTO = z.object(
    {
        id: uuidSchema,
        fullName: nameSchema,
        email: emailSchema,
        mobile: phoneSchema.nullable(),
        createdAt: timestampSchema,
        updatedAt: timestampSchema,
    },
    { error: "Customer data is in an invalid format." },
);

export type CreateCustomerDTO = z.infer<typeof CreateCustomerDTO>;
export type UpdateCustomerDTO = z.infer<typeof UpdateCustomerDTO>;
export type ResponseCustomerDTO = z.infer<typeof ResponseCustomerDTO>;
