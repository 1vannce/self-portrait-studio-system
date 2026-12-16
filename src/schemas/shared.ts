import { z } from "zod";

// Shared, independently maintained Zod primitives for DTO validation.
// These are intentionally not derived from the Drizzle table definitions.
// Every schema provides user-facing messages rather than Zod defaults.

export const uuidSchema = z.uuid({
    error: "Select a valid record.",
});

export const emailSchema = z
    .email({
        error: "Enter a valid email address.",
    })
    .max(254, {
        error: "Email address must be 254 characters or fewer.",
    });

export const passwordSchema = z
    .string({
        error: "Enter a password.",
    })
    .min(12, {
        error: "Password must be at least 12 characters.",
    })
    .max(128, {
        error: "Password must be 128 characters or fewer.",
    });

export const loginPasswordSchema = z
    .string({ error: "Enter a password." })
    .min(1, { error: "Enter a password." })
    .max(128, { error: "Password must be 128 characters or fewer." });

export const nameSchema = z
    .string({ error: "Enter a name." })
    .trim()
    .min(1, { error: "Name is required." })
    .max(150, { error: "Name must be 150 characters or fewer." });

export function normalizeMobile(value: string): string {
    const trimmed = value.trim();
    const digits = trimmed.replace(/\D/g, "");

    if (digits.startsWith("63") && digits.length === 12) {
        return `0${digits.slice(2)}`;
    }

    if (trimmed.startsWith("+")) {
        return `+${digits}`;
    }

    return digits;
}

export const phoneSchema = z
    .string({ error: "Enter a mobile number." })
    .trim()
    .min(7, { error: "Mobile number is too short." })
    .max(30, { error: "Mobile number must be 30 characters or fewer." })
    .regex(/^[+0-9()\-\s]+$/, {
        error: "Enter a valid mobile number using digits, spaces, +, -, or parentheses.",
    })
    .transform(normalizeMobile);

export const shortTextSchema = z
    .string({ error: "Enter a value." })
    .trim()
    .min(1, { error: "This field is required." })
    .max(100, { error: "This field must be 100 characters or fewer." });

export const longTextSchema = z
    .string({ error: "Enter a value." })
    .trim()
    .min(1, { error: "This field is required." })
    .max(5000, { error: "This field must be 5,000 characters or fewer." });

const decimalMoneyPattern = /^\d{1,10}(?:\.\d{1,2})?$/;

function formatDecimalMoney(value: string): string {
    const [wholePart, fractionPart] = value.split(".");
    let fraction = "";

    if (fractionPart !== undefined) {
        fraction = fractionPart;
    }

    if (fraction.length === 0) {
        fraction = "00";
    } else if (fraction.length === 1) {
        fraction = `${fraction}0`;
    }

    return `${wholePart}.${fraction}`;
}

export const decimalMoneySchema = z
    .union(
        [
            z
                .number({ error: "Enter an amount." })
                .finite({ error: "Enter a valid amount." })
                .nonnegative({ error: "Amount cannot be negative." })
                .max(9_999_999_999.99, { error: "Amount is too large." })
                .refine(
                    (value) => decimalMoneyPattern.test(String(value)),
                    {
                        error: "Enter a non-negative amount with up to 2 decimal places.",
                    },
                ),
            z
                .string({ error: "Enter an amount." })
                .trim()
                .regex(decimalMoneyPattern, {
                    error: "Enter a non-negative amount with up to 2 decimal places.",
                }),
        ],
        { error: "Enter a valid amount, such as 500.00." },
    )
    .transform((value) => {
        if (typeof value === "number") {
            return formatDecimalMoney(String(value));
        }

        return formatDecimalMoney(value);
    });

export const timestampSchema = z.coerce.date({
    error: "Enter a valid date and time.",
});

/** A calendar date as "YYYY-MM-DD", read in studio local time (Asia/Manila). */
export const studioDateSchema = z.iso.date({
    error: "Enter a valid date (YYYY-MM-DD).",
});

export const jsonObjectSchema = z.record(z.string(), z.unknown(), {
    error: "Enter a valid JSON object.",
});

export const reservationStatusSchema = z.enum(
    [
        "confirmed",
        "checked_in",
        "in_session",
        "completed",
        "cancelled",
        "no_show",
    ],
    { error: "Select a valid reservation status." },
);

export const paymentMethodSchema = z.enum(["cash", "qrph"], {
    error: "Select a valid payment method (cash or QRPH).",
});

export const staffRoleSchema = z.enum(["staff", "admin"], {
    error: "Select a valid staff role (staff or admin).",
});

export const auditActionSchema = z.enum(
    ["create", "update", "deactivate", "login", "logout", "login_failed"],
    { error: "Select a valid audit action." },
);

/** Whole-number schema with a friendly field label. */
export function integerSchema(
    label: string,
    minimum: number,
    maximum?: number,
) {
    const base = z
        .number({ error: `${label} must be a number.` })
        .int({ error: `${label} must be a whole number.` })
        .min(minimum, {
            error:
                minimum <= 0
                    ? `${label} cannot be negative.`
                    : `${label} must be at least ${minimum}.`,
        });

    return maximum === undefined
        ? base
        : base.max(maximum, { error: `${label} must be ${maximum} or less.` });
}

/** Boolean schema with a friendly field label. */
export function booleanSchema(label: string) {
    return z.boolean({ error: `${label} must be true or false.` });
}
