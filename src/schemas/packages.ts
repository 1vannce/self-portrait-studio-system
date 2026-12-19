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

type IncludedPaxValue = {
    maxPax?: number;
    includedPax?: number;
};

type QuoteOnlyTermsValue = {
    isQuoteOnly: boolean;
    price?: string | null;
    sessionMin?: number | null;
};

const maximumPaxSchema = integerSchema("Maximum guests", 1);
const includedPaxSchema = integerSchema("Included guests", 1);
const sessionDurationSchema = integerSchema("Session length", 1);
const selectionTimeSchema = integerSchema("Selection time", 0);
const overtimeIntervalSchema = integerSchema("Overtime interval", 1);
const quoteOnlySchema = booleanSchema("Quote-only status");
const activeStatusSchema = booleanSchema("Active status");

function validateQuoteOnlyTerms(
    value: QuoteOnlyTermsValue,
    context: z.RefinementCtx,
): void {
    if (value.isQuoteOnly) {
        if (value.price !== undefined && value.price !== null) {
            context.addIssue({
                code: "custom",
                path: ["price"],
                message: "Quote-only packages cannot have a fixed price.",
            });
        }

        if (value.sessionMin !== undefined && value.sessionMin !== null) {
            context.addIssue({
                code: "custom",
                path: ["sessionMin"],
                message: "Quote-only packages cannot have a session length.",
            });
        }

        return;
    }

    if (value.price === undefined || value.price === null) {
        context.addIssue({
            code: "custom",
            path: ["price"],
            message: "Enter a price for a fixed-price package.",
        });
    }

    if (value.sessionMin === undefined || value.sessionMin === null) {
        context.addIssue({
            code: "custom",
            path: ["sessionMin"],
            message: "Enter a session length for a fixed-price package.",
        });
    }
}

function validateIncludedPax(
    value: IncludedPaxValue,
    context: z.RefinementCtx,
): void {
    if (
        value.maxPax !== undefined &&
        value.includedPax !== undefined &&
        value.includedPax > value.maxPax
    ) {
        context.addIssue({
            code: "custom",
            path: ["includedPax"],
            message: "Included guests cannot be more than the maximum guests.",
        });
    }
}

// CREATE DTO
export const CreatePackageDTO = z
    .strictObject(
        {
            name: nameSchema,
            inclusions: longTextSchema,
            isQuoteOnly: quoteOnlySchema,
            price: decimalMoneySchema.nullable().optional(),
            maxPax: maximumPaxSchema,
            includedPax: includedPaxSchema.optional(),
            sessionMin: sessionDurationSchema.nullable().optional(),
            selectionMin: selectionTimeSchema,
            overtimeIntervalMin: overtimeIntervalSchema,
            overtimeRate: decimalMoneySchema,
            isActive: activeStatusSchema.optional(),
        },
        { error: "Provide package details using only the supported fields." },
    )
    .superRefine(validateQuoteOnlyTerms)
    .superRefine(validateIncludedPax);

// UPDATE DTO
export const UpdatePackageDTO = z
    .strictObject(
        {
            name: nameSchema,
            inclusions: longTextSchema,
            isQuoteOnly: quoteOnlySchema,
            price: decimalMoneySchema.nullable(),
            maxPax: maximumPaxSchema,
            includedPax: includedPaxSchema,
            sessionMin: sessionDurationSchema.nullable(),
            selectionMin: selectionTimeSchema,
            overtimeIntervalMin: overtimeIntervalSchema,
            overtimeRate: decimalMoneySchema,
            isActive: activeStatusSchema,
        },
        { error: "Only editable package details can be updated." },
    )
    .partial();

// INTERNAL COMPLETE STATE DTO
export const PackageStateDTO = z
    .object(
        {
            name: nameSchema,
            inclusions: longTextSchema,
            isQuoteOnly: quoteOnlySchema,
            price: decimalMoneySchema.nullable(),
            maxPax: maximumPaxSchema,
            includedPax: includedPaxSchema,
            sessionMin: sessionDurationSchema.nullable(),
            selectionMin: selectionTimeSchema,
            overtimeIntervalMin: overtimeIntervalSchema,
            overtimeRate: decimalMoneySchema,
            isActive: activeStatusSchema,
        },
        { error: "Package details are in an invalid format." },
    )
    .superRefine(validateQuoteOnlyTerms)
    .superRefine(validateIncludedPax);

// GLOBAL OVERTIME RULE DTO
export const UpdatePackageOvertimeDTO = z.strictObject(
    {
        overtimeIntervalMin: overtimeIntervalSchema,
        overtimeRate: decimalMoneySchema,
    },
    { error: "Provide valid overtime rule details." },
);

// RESPONSE DTO
export const ResponsePackageDTO = z
    .object(
        {
            id: uuidSchema,
            name: nameSchema,
            inclusions: longTextSchema,
            isQuoteOnly: quoteOnlySchema,
            price: decimalMoneySchema.nullable(),
            maxPax: maximumPaxSchema,
            includedPax: includedPaxSchema,
            sessionMin: sessionDurationSchema.nullable(),
            selectionMin: selectionTimeSchema,
            overtimeIntervalMin: overtimeIntervalSchema,
            overtimeRate: decimalMoneySchema,
            isActive: activeStatusSchema,
            createdAt: timestampSchema,
            updatedAt: timestampSchema,
        },
        { error: "Package data is in an invalid format." },
    )
    .superRefine(validateQuoteOnlyTerms)
    .superRefine(validateIncludedPax);

export type CreatePackageDTO = z.infer<typeof CreatePackageDTO>;
export type CreatePackageInput = z.input<typeof CreatePackageDTO>;
export type UpdatePackageDTO = z.infer<typeof UpdatePackageDTO>;
export type UpdatePackageInput = z.input<typeof UpdatePackageDTO>;
export type PackageStateDTO = z.infer<typeof PackageStateDTO>;
export type UpdatePackageOvertimeDTO = z.infer<
    typeof UpdatePackageOvertimeDTO
>;
export type UpdatePackageOvertimeInput = z.input<
    typeof UpdatePackageOvertimeDTO
>;
export type ResponsePackageDTO = z.infer<typeof ResponsePackageDTO>;
