import { z } from "zod";

import {
    auditActionSchema,
    jsonObjectSchema,
    shortTextSchema,
    timestampSchema,
    uuidSchema,
} from "./shared";

const ipAddressValueSchema = z
    .string({ error: "IP address must be text." })
    .trim()
    .min(1, { error: "IP address cannot be empty." })
    .max(45, { error: "IP address must be 45 characters or fewer." })
    .nullable();

export const CreateAuditLogDTO = z.strictObject(
    {
        staffId: uuidSchema.nullable().optional(),
        action: auditActionSchema,
        tableName: shortTextSchema,
        recordId: uuidSchema.nullable().optional(),
        oldValues: jsonObjectSchema.nullable().optional(),
        newValues: jsonObjectSchema.nullable().optional(),
        ipAddress: ipAddressValueSchema.optional(),
    },
    { error: "Provide audit log details using only the supported fields." },
);

// Audit logs are append-only. No fields are editable after creation.
export const UpdateAuditLogDTO = z.strictObject(
    {},
    { error: "Audit logs are append-only and cannot be modified." },
);

export const ResponseAuditLogDTO = z.object(
    {
        id: uuidSchema,
        staffId: uuidSchema.nullable(),
        action: auditActionSchema,
        tableName: shortTextSchema,
        recordId: uuidSchema.nullable(),
        oldValues: jsonObjectSchema.nullable(),
        newValues: jsonObjectSchema.nullable(),
        ipAddress: ipAddressValueSchema,
        createdAt: timestampSchema,
    },
    { error: "Audit log data is in an invalid format." },
);

export type CreateAuditLogDTO = z.infer<typeof CreateAuditLogDTO>;
export type UpdateAuditLogDTO = z.infer<typeof UpdateAuditLogDTO>;
export type ResponseAuditLogDTO = z.infer<typeof ResponseAuditLogDTO>;
