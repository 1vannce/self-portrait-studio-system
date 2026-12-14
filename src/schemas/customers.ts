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

// CREATE DTO
export const CreateCustomerDTO = z.strictObject(customerFields, {
    error: "Provide customer details using only the supported fields.",
});

// UPDATE DTO
export const UpdateCustomerDTO = z
    .strictObject(customerFields, {
        error: "Only editable customer details can be updated.",
    })
    .partial();

// RESPONSE DTO
export const ResponseCustomerDTO = z.object(
    {
        id: uuidSchema,
        ...customerFields,
        createdAt: timestampSchema,
        updatedAt: timestampSchema,
    },
    { error: "Customer data is in an invalid format." },
);

export type CreateCustomerDTO = z.infer<typeof CreateCustomerDTO>;
export type UpdateCustomerDTO = z.infer<typeof UpdateCustomerDTO>;
export type ResponseCustomerDTO = z.infer<typeof ResponseCustomerDTO>;
