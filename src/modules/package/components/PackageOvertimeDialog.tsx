"use client";

import { useState, type FormEvent } from "react";
import type { ZodError } from "zod";

import ConfirmDialog from "@/components/ui/ConfirmDialog";
import Icon from "@/components/ui/Icons";
import type { PackageRecord } from "@/components/types/front-desk.types";
import type { ActionResult } from "@/lib/actions";
import { UpdatePackageOvertimeDTO } from "@/schemas";

import { updatePackageOvertimeAction } from "../package.actions";

type PackageOvertimeDialogProps = {
    currentRule: {
        overtimeRate: string;
        overtimeIntervalMin: number;
    };
    onClose: () => void;
    onSaved: (packages: PackageRecord[]) => void;
};

const titleId = "overtime-editor-title";
const descriptionId = "overtime-editor-description";

function fieldErrorsFromZod(error: ZodError): Record<string, string[]> {
    const mapped: Record<string, string[]> = {};

    for (const issue of error.issues) {
        let field = "form";
        if (issue.path.length > 0) {
            field = issue.path.map((segment) => String(segment)).join(".");
        }

        const messages = mapped[field] ?? [];
        messages.push(issue.message);
        mapped[field] = messages;
    }

    return mapped;
}

function firstFieldError(
    fieldErrors: Record<string, string[]>,
    field: string,
): string | null {
    const messages = fieldErrors[field];
    if (!messages || messages.length === 0) {
        return null;
    }

    return messages[0];
}

function describedByFor(errorId: string, message: string | null) {
    if (message !== null) {
        return errorId;
    }

    return undefined;
}

function parseNumberInput(value: string): number {
    const trimmed = value.trim();
    if (trimmed.length === 0) {
        return Number.NaN;
    }

    return Number(trimmed);
}

function submitLabel(isSubmitting: boolean): string {
    if (isSubmitting) {
        return "Saving…";
    }

    return "Save overtime rule";
}

export default function PackageOvertimeDialog({
    currentRule,
    onClose,
    onSaved,
}: PackageOvertimeDialogProps) {
    const [overtimeRate, setOvertimeRate] = useState(currentRule.overtimeRate);
    const [overtimeIntervalMin, setOvertimeIntervalMin] = useState(
        String(currentRule.overtimeIntervalMin),
    );
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);
    const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>(
        {},
    );

    const overtimeIntervalMinError = firstFieldError(
        fieldErrors,
        "overtimeIntervalMin",
    );
    const overtimeRateError = firstFieldError(fieldErrors, "overtimeRate");

    function handleCloseRequest() {
        if (isSubmitting) {
            return;
        }

        onClose();
    }

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (isSubmitting) {
            return;
        }

        setFormError(null);
        setFieldErrors({});

        const parsed = UpdatePackageOvertimeDTO.safeParse({
            overtimeIntervalMin: parseNumberInput(overtimeIntervalMin),
            overtimeRate,
        });

        if (!parsed.success) {
            setFieldErrors(fieldErrorsFromZod(parsed.error));
            return;
        }

        setIsSubmitting(true);

        let result: ActionResult<PackageRecord[]>;
        try {
            result = await updatePackageOvertimeAction(parsed.data);
        } catch {
            setIsSubmitting(false);
            setFormError("Unable to save the overtime rule. Please try again.");
            return;
        }

        setIsSubmitting(false);

        if (!result.success) {
            setFormError(result.error);
            if (result.fieldErrors) {
                setFieldErrors(result.fieldErrors);
            }
            return;
        }

        onSaved(result.data);
    }

    return (
        <ConfirmDialog
            open
            closeDisabled={isSubmitting}
            labelledBy={titleId}
            describedBy={descriptionId}
            onRequestClose={handleCloseRequest}
            backdropClassName="modal-backdrop"
            dialogClassName="overtime-editor-modal"
        >
            <div className="modal-header">
                <div>
                    <h2 id={titleId}>Edit overtime rule</h2>
                    <p id={descriptionId}>
                        This rule applies to every package, including inactive
                        ones.
                    </p>
                </div>
                <button
                    type="button"
                    className="modal-close"
                    aria-label="Close overtime editor"
                    disabled={isSubmitting}
                    onClick={handleCloseRequest}
                >
                    <Icon name="close" />
                </button>
            </div>

            <form
                className="overtime-editor-form"
                onSubmit={handleSubmit}
                noValidate
            >
                <div className="modal-content overtime-editor-content">
                    {renderFormError(formError)}
                    <div className="package-editor-row">
                        <div className="field">
                            <label htmlFor="overtime-rate">
                                Overtime rate (₱)
                            </label>
                            <input
                                id="overtime-rate"
                                name="overtimeRate"
                                type="text"
                                inputMode="decimal"
                                placeholder="150.00"
                                value={overtimeRate}
                                required
                                autoFocus
                                disabled={isSubmitting}
                                aria-invalid={overtimeRateError !== null}
                                aria-describedby={describedByFor(
                                    "overtime-rate-error",
                                    overtimeRateError,
                                )}
                                onChange={(event) =>
                                    setOvertimeRate(event.target.value)
                                }
                            />
                            {renderFieldError(
                                "overtime-rate-error",
                                overtimeRateError,
                            )}
                        </div>

                        <div className="field">
                            <label htmlFor="overtime-interval">
                                Overtime interval (min)
                            </label>
                            <input
                                id="overtime-interval"
                                name="overtimeIntervalMin"
                                type="number"
                                inputMode="numeric"
                                min={1}
                                step={1}
                                value={overtimeIntervalMin}
                                required
                                disabled={isSubmitting}
                                aria-invalid={overtimeIntervalMinError !== null}
                                aria-describedby={describedByFor(
                                    "overtime-interval-error",
                                    overtimeIntervalMinError,
                                )}
                                onChange={(event) =>
                                    setOvertimeIntervalMin(event.target.value)
                                }
                            />
                            {renderFieldError(
                                "overtime-interval-error",
                                overtimeIntervalMinError,
                            )}
                        </div>
                    </div>
                </div>

                <div className="modal-footer">
                    <button
                        type="button"
                        className="button secondary"
                        disabled={isSubmitting}
                        onClick={handleCloseRequest}
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        className="button primary"
                        disabled={isSubmitting}
                        aria-busy={isSubmitting}
                    >
                        {submitLabel(isSubmitting)}
                    </button>
                </div>
            </form>
        </ConfirmDialog>
    );
}

function renderFormError(message: string | null) {
    if (message === null) {
        return null;
    }

    return (
        <p className="overtime-editor-error" role="alert">
            {message}
        </p>
    );
}

function renderFieldError(id: string, message: string | null) {
    if (message === null) {
        return null;
    }

    return (
        <p className="field-error" id={id}>
            {message}
        </p>
    );
}
