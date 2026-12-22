"use client";

import { useState } from "react";

import type { ActionResult } from "@/lib/actions";

type FieldErrors = Record<string, string[]>;

/**
 * Runs a server action for a form: tracks whether it is running and what went
 * wrong. A second call while one is running is ignored, so a double click
 * cannot send the same change twice. `onConflict` runs when the server says the
 * data on screen is out of date, such as a time slot someone else just took.
 */
export function useAction<T>(
    onSuccess: (data: T) => void,
    onConflict?: () => void,
) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

    async function run(request: () => Promise<ActionResult<T>>) {
        if (busy) {
            return;
        }
        setBusy(true);
        setError(null);
        setFieldErrors({});
        try {
            const result = await request();
            setBusy(false);
            if (result.success) {
                onSuccess(result.data);
                return;
            }
            setError(result.error);
            setFieldErrors(result.fieldErrors ?? {});
            if (result.code === "CONFLICT") {
                onConflict?.();
            }
        } catch {
            setBusy(false);
            setError("Could not reach the server. Check the connection and try again.");
        }
    }

    return { busy, error, fieldErrors, run, setError };
}
