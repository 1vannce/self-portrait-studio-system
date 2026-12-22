import { z } from "zod";

import {
    emailSchema,
    integerSchema,
    nameSchema,
    phoneSchema,
    shortTextSchema,
    studioDateSchema,
    uuidSchema,
} from "./shared";

export const startTimeSchema = z
    .string({ error: "Pick a start time." })
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, { error: "Pick a start time." });

const guestsSchema = z.strictObject(
    {
        adults: integerSchema("Adults", 0, 8),
        children: integerSchema("Children", 0, 8),
        toddlers: integerSchema("Toddlers", 0, 8),
        pets: integerSchema("Pets", 0, 10),
    },
    { error: "Tell us who is joining." },
);

const addonSelectionSchema = z.strictObject(
    {
        addonId: uuidSchema,
        quantity: integerSchema("Quantity", 1, 20),
    },
    { error: "Choose add-ons using only the supported fields." },
);

const occasionSchema = shortTextSchema.nullable().optional();

const sessionChoiceFields = {
    packageId: uuidSchema,
    guests: guestsSchema,
    backdrops: z
        .array(shortTextSchema, { error: "Choose a backdrop." })
        .min(1, { error: "Choose a backdrop." })
        .max(4, { error: "Choose at most 4 backdrops." }),
    occasion: occasionSchema,
    addons: z
        .array(addonSelectionSchema)
        .max(10, { error: "Choose at most 10 add-ons." }),
};

// What a customer submits from their booking link. Prices, the package terms,
// and the customer all come from the server, never from this input.
export const CreateBookingDTO = z.strictObject(
    {
        token: z.string({ error: "This booking link is not valid." }),
        ...sessionChoiceFields,
        date: studioDateSchema,
        startTime: startTimeSchema,
        extended: z.boolean({ error: "Choose whether to extend." }),
        // Required only for a Messenger contact booking a first time.
        name: nameSchema.optional(),
        email: emailSchema,
    },
    { error: "Provide booking details using only the supported fields." },
);

// What staff submit for a walk-in or a reservation taken at the front desk.
export const CreateStaffReservationDTO = z.strictObject(
    {
        ...sessionChoiceFields,
        kind: z.enum(["walk_in", "scheduled"], {
            error: "Choose walk-in or scheduled.",
        }),
        date: studioDateSchema,
        startTime: startTimeSchema,
        fullName: nameSchema,
        email: emailSchema,
        mobile: phoneSchema.optional(),
    },
    { error: "Provide reservation details using only the supported fields." },
);

export const RescheduleReservationDTO = z.strictObject(
    { date: studioDateSchema, startTime: startTimeSchema },
    { error: "Choose a new date and time." },
);

// Quantity 0 takes the add-on off the reservation.
export const SetReservationAddonDTO = z.strictObject(
    { addonId: uuidSchema, quantity: integerSchema("Quantity", 0, 20) },
    { error: "Choose an add-on and a quantity." },
);

export type CreateStaffReservationDTO = z.infer<
    typeof CreateStaffReservationDTO
>;
export type RescheduleReservationDTO = z.infer<typeof RescheduleReservationDTO>;
export type SetReservationAddonDTO = z.infer<typeof SetReservationAddonDTO>;
export type CreateBookingDTO = z.infer<typeof CreateBookingDTO>;
