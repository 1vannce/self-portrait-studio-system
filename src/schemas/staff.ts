import { z } from "zod";

import {
    booleanSchema,
    emailSchema,
    passwordSchema,
    nameSchema,
    staffRoleSchema,
    timestampSchema,
    uuidSchema,
} from "./shared";

const staffFields = {
    fullName: nameSchema,
    email: emailSchema,
    password: passwordSchema,
    role: staffRoleSchema,
    isActive: booleanSchema("Active status"),
};

// CREATE DTO
export const CreateStaffDTO = z.strictObject(
    {
        ...staffFields,
        isActive: staffFields.isActive.optional(),
    },
    { error: "Provide staff details using only the supported fields." },
);

// UPDATE DTO
export const UpdateStaffDTO = z
    .strictObject(staffFields, {
        error: "Only editable staff details can be updated.",
    })
    .partial();

// RESPONSE DTO
export const ResponseStaffDTO = z.object(
    {
        id: uuidSchema,
        ...staffFields,
        createdAt: timestampSchema,
        updatedAt: timestampSchema,
    },
    { error: "Staff data is in an invalid format." },
);

// LOGIN DTO
export const StaffLoginFieldsDTO = z.strictObject(
    {
        email: emailSchema,
        password: passwordSchema,
    },
    { error: "Invalid Email or Password" },
);

export type CreateStaffDTO = z.infer<typeof CreateStaffDTO>;
export type UpdateStaffDTO = z.infer<typeof UpdateStaffDTO>;
export type StaffLoginFieldsDTO = z.infer<typeof CreateStaffDTO>;
export type ResponseStaffDTO = z.infer<typeof ResponseStaffDTO>;
