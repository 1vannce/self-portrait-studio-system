import { z } from "zod";

import {
    booleanSchema,
    emailSchema,
    loginPasswordSchema,
    nameSchema,
    passwordSchema,
    staffRoleSchema,
    timestampSchema,
    uuidSchema,
} from "./shared";

const staffFields = {
    fullName: nameSchema,
    email: emailSchema,
    role: staffRoleSchema,
    isActive: booleanSchema("Active status"),
};

// CREATE DTO
export const CreateStaffDTO = z.strictObject(
    {
        ...staffFields,
        password: passwordSchema,
        isActive: staffFields.isActive.optional(),
    },
    { error: "Provide staff details using only the supported fields." },
);

// DATABASE INSERT DTO (password is sent to Supabase Auth, never stored here)
export const CreateStaffRecordDTO = CreateStaffDTO.omit({ password: true }).extend(
    {
        authUserId: uuidSchema,
    },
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
        password: loginPasswordSchema,
    },
    { error: "Enter a valid email and password." },
);

export type CreateStaffDTO = z.infer<typeof CreateStaffDTO>;
export type CreateStaffRecordDTO = z.infer<typeof CreateStaffRecordDTO>;
export type UpdateStaffDTO = z.infer<typeof UpdateStaffDTO>;
export type StaffLoginFieldsDTO = z.infer<typeof StaffLoginFieldsDTO>;
export type ResponseStaffDTO = z.infer<typeof ResponseStaffDTO>;
