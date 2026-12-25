import { z } from "zod";

import {
    shortTextSchema,
    studioDateSchema,
    timestampSchema,
    uuidSchema,
} from "./shared";

// CREATE DTO
export const CreateBlockedDateDTO = z.strictObject(
    {
        date: studioDateSchema,
        reason: z
            .string({ error: "Enter a reason." })
            .trim()
            .min(1, { error: "Enter a reason." })
            .max(100, { error: "Reason must be 100 characters or fewer." }),
    },
    { error: "Provide a date and a reason." },
);

// RESPONSE DTO
export const ResponseBlockedDateDTO = z.object(
    {
        id: uuidSchema,
        date: studioDateSchema,
        reason: shortTextSchema,
        createdAt: timestampSchema,
        updatedAt: timestampSchema,
    },
    { error: "Blocked date data is in an invalid format." },
);

export type CreateBlockedDateDTO = z.infer<typeof CreateBlockedDateDTO>;
export type ResponseBlockedDateDTO = z.infer<typeof ResponseBlockedDateDTO>;
