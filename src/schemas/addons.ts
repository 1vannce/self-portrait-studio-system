import { z } from "zod";

import {
    booleanSchema,
    decimalMoneySchema,
    nameSchema,
    timestampSchema,
    uuidSchema,
} from "./shared";

const addonFields = {
    name: nameSchema,
    description: z
        .string({ error: "Enter a description." })
        .trim()
        .min(1, { error: "Description is required." })
        .max(2000, { error: "Description must be 2,000 characters or fewer." }),
    price: decimalMoneySchema,
    unit: z
        .string({ error: "Enter a unit." })
        .trim()
        .min(1, { error: "Unit is required." })
        .max(50, { error: "Unit must be 50 characters or fewer." }),
    allowsQuantity: booleanSchema("Allows quantity"),
    isActive: booleanSchema("Active status"),
};

// CREATE DTO
export const CreateAddonDTO = z.strictObject(
    {
        ...addonFields,
        isActive: addonFields.isActive.optional(),
    },
    { error: "Provide add-on details using only the supported fields." },
);

// UPDATE DTO
export const UpdateAddonDTO = z
    .strictObject(addonFields, {
        error: "Only editable add-on details can be updated.",
    })
    .partial();

// RESPONSE PAYLOAD DTO
export const ResponseAddonDTO = z.object(
    {
        id: uuidSchema,
        ...addonFields,
        createdAt: timestampSchema,
        updatedAt: timestampSchema,
    },
    { error: "Add-on data is in an invalid format." },
);

// INTERNAL COMPLETE STATE DTO
export const AddonStateDTO = z.object(addonFields, {
    error: "Add-on details are in an invalid format.",
});

export type CreateAddonInput = z.input<typeof CreateAddonDTO>;
export type CreateAddonDTO = z.infer<typeof CreateAddonDTO>;
export type UpdateAddonInput = z.input<typeof UpdateAddonDTO>;
export type UpdateAddonDTO = z.infer<typeof UpdateAddonDTO>;
export type AddonStateDTO = z.infer<typeof AddonStateDTO>;
export type ResponseAddonDTO = z.infer<typeof ResponseAddonDTO>;
