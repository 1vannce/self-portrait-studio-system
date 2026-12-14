import { z } from "zod";

import {
    booleanSchema,
    decimalMoneySchema,
    integerSchema,
    longTextSchema,
    nameSchema,
    timestampSchema,
    uuidSchema,
} from "./shared";

const packageFields = {
    name: nameSchema,
    inclusions: longTextSchema,
    price: decimalMoneySchema,
    maxPax: integerSchema("Maximum guests", 1),
    sessionMin: integerSchema("Session length", 1),
    selectionMin: integerSchema("Selection time", 0),
    overtimeIntervalMin: integerSchema("Overtime interval", 1),
    overtimeRate: decimalMoneySchema,
    isActive: booleanSchema("Active status"),
};

// CREATE DTO
export const CreatePackageDTO = z.strictObject(
    {
        ...packageFields,
        isActive: packageFields.isActive.optional(),
    },
    { error: "Provide package details using only the supported fields." },
);

// UPDATE DTO
export const UpdatePackageDTO = z
    .strictObject(packageFields, {
        error: "Only editable package details can be updated.",
    })
    .partial();

// RESPONSE DTO
export const ResponsePackageDTO = z.object(
    {
        id: uuidSchema,
        ...packageFields,
        createdAt: timestampSchema,
        updatedAt: timestampSchema,
    },
    { error: "Package data is in an invalid format." },
);

export type CreatePackageDTO = z.infer<typeof CreatePackageDTO>;
export type UpdatePackageDTO = z.infer<typeof UpdatePackageDTO>;
export type ResponsePackageDTO = z.infer<typeof ResponsePackageDTO>;
