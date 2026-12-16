import { z } from "zod";

import {
    shortTextSchema,
    studioDateSchema,
    timestampSchema,
    uuidSchema,
} from "./shared";

// RESPONSE DTO
// Blocked dates have no admin screen yet, so there are no create or update DTOs.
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

export type ResponseBlockedDateDTO = z.infer<typeof ResponseBlockedDateDTO>;
