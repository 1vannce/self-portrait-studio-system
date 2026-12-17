import { ZodError } from "zod";

export type ActionErrorCode =
    | "UNAUTHORIZED"
    | "FORBIDDEN"
    | "VALIDATION_ERROR"
    | "NOT_FOUND"
    | "CONFLICT"
    | "UNKNOWN";

export type ActionResult<T> =
    | { success: true; data: T }
    | {
          success: false;
          code: ActionErrorCode;
          error: string;
          fieldErrors?: Record<string, string[]>;
      };

export type ActionConflict = {
    field?: string;
    message: string;
};

export type HandleActionErrorOptions = {
    fallbackMessage: string;
    conflict?: ActionConflict;
};

export class ActionError extends Error {
    readonly code: ActionErrorCode;

    constructor(code: ActionErrorCode, message: string) {
        super(message);
        this.name = "ActionError";
        this.code = code;
    }
}

export function failure(
    code: ActionErrorCode,
    error: string,
    fieldErrors?: Record<string, string[]>,
): ActionResult<never> {
    return {
        success: false,
        code,
        error,
        ...(fieldErrors ? { fieldErrors } : {}),
    };
}

export function validationFailure(
    error: ZodError,
    fallbackMessage = "Enter valid details.",
): ActionResult<never> {
    const fieldErrors: Record<string, string[]> = {};

    for (const issue of error.issues) {
        const field =
            issue.path.length > 0
                ? issue.path.map((segment) => String(segment)).join(".")
                : "form";
        const messages = fieldErrors[field] ?? [];
        messages.push(issue.message);
        fieldErrors[field] = messages;
    }

    return failure(
        "VALIDATION_ERROR",
        error.issues[0]?.message ?? fallbackMessage,
        fieldErrors,
    );
}

export function isUniqueViolation(error: unknown): boolean {
    if (typeof error !== "object" || error === null) {
        return false;
    }

    if ("code" in error && error.code === "23505") {
        return true;
    }

    return "cause" in error && isUniqueViolation(error.cause);
}

/** True for SQLSTATE 23P01, such as two reservations holding the same time slot. */
export function isExclusionViolation(error: unknown): boolean {
    if (typeof error !== "object" || error === null) {
        return false;
    }

    if ("code" in error && error.code === "23P01") {
        return true;
    }

    return "cause" in error && isExclusionViolation(error.cause);
}

export function handleActionError(
    error: unknown,
    options: HandleActionErrorOptions,
): ActionResult<never> {
    if (error instanceof ActionError) {
        return failure(error.code, error.message);
    }

    if (error instanceof ZodError) {
        return validationFailure(error);
    }

    if (isUniqueViolation(error)) {
        const message =
            options.conflict?.message ??
            "A record with these details already exists.";
        const field = options.conflict?.field;

        return failure(
            "CONFLICT",
            message,
            field ? { [field]: [message] } : undefined,
        );
    }

    return failure("UNKNOWN", options.fallbackMessage);
}
