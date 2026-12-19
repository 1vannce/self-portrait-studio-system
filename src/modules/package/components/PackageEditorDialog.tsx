"use client";

import { useState, type FormEvent } from "react";
import type { ZodError } from "zod";

import ConfirmDialog from "@/components/ui/ConfirmDialog";
import Icon from "@/components/ui/Icons";
import type { PackageRecord } from "@/components/types/front-desk.types";
import type { ActionResult } from "@/lib/actions";
import { CreatePackageDTO, UpdatePackageDTO } from "@/schemas";

import { createPackageAction, updatePackageAction } from "../package.actions";

type PackageEditorDialogProps = {
    mode: "create" | "edit";
    pack: PackageRecord | null;
    referencePackage: PackageRecord | null;
    onClose: () => void;
    onSaved: (saved: PackageRecord) => void;
};

const titleId = "package-editor-title";
const descriptionId = "package-editor-description";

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

function numberInputValue(value: number | null | undefined): string {
    if (value === null || value === undefined) {
        return "";
    }

    return String(value);
}

function parseNumberInput(value: string): number {
    const trimmed = value.trim();
    if (trimmed.length === 0) {
        return Number.NaN;
    }

    return Number(trimmed);
}

function quoteOnlyNull(value: string, isQuoteOnly: boolean): string | null {
    if (isQuoteOnly) {
        return null;
    }

    return value;
}

function parseOptionalInteger(
    value: string,
    isQuoteOnly: boolean,
): number | null {
    if (isQuoteOnly) {
        return null;
    }

    return parseNumberInput(value);
}

function dialogTitle(mode: PackageEditorDialogProps["mode"]): string {
    if (mode === "edit") {
        return "Edit package";
    }

    return "Add package";
}

function dialogSubtitle(mode: PackageEditorDialogProps["mode"]): string {
    if (mode === "edit") {
        return "Update this package's terms. Use the row menu to change its status.";
    }

    return "Create a session format for reservations and the booking portal.";
}

function submitLabel(
    mode: PackageEditorDialogProps["mode"],
    isSubmitting: boolean,
): string {
    if (isSubmitting) {
        return "Saving…";
    }

    if (mode === "edit") {
        return "Save changes";
    }

    return "Add package";
}

export default function PackageEditorDialog({
    mode,
    pack,
    referencePackage,
    onClose,
    onSaved,
}: PackageEditorDialogProps) {
    const [name, setName] = useState(pack?.name ?? "");
    const [inclusions, setInclusions] = useState(pack?.inclusions ?? "");
    const [isQuoteOnly, setIsQuoteOnly] = useState(pack?.isQuoteOnly ?? false);
    const [price, setPrice] = useState(pack?.price ?? "");
    const [sessionMin, setSessionMin] = useState(
        numberInputValue(pack?.sessionMin),
    );
    const [maxPax, setMaxPax] = useState(numberInputValue(pack?.maxPax));
    const [includedPax, setIncludedPax] = useState(() => {
        if (pack !== null) {
            return numberInputValue(pack.includedPax);
        }

        return "1";
    });
    const [selectionMin, setSelectionMin] = useState(
        numberInputValue(pack?.selectionMin),
    );
    const [overtimeRate, setOvertimeRate] = useState(() => {
        if (referencePackage !== null) {
            return referencePackage.overtimeRate;
        }

        return "";
    });
    const [overtimeIntervalMin, setOvertimeIntervalMin] = useState(() => {
        if (referencePackage !== null) {
            return String(referencePackage.overtimeIntervalMin);
        }

        return "";
    });
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);
    const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>(
        {},
    );

    const nameError = firstFieldError(fieldErrors, "name");
    const inclusionsError = firstFieldError(fieldErrors, "inclusions");
    const isQuoteOnlyError = firstFieldError(fieldErrors, "isQuoteOnly");
    const priceError = firstFieldError(fieldErrors, "price");
    const sessionMinError = firstFieldError(fieldErrors, "sessionMin");
    const maxPaxError = firstFieldError(fieldErrors, "maxPax");
    const includedPaxError = firstFieldError(fieldErrors, "includedPax");
    const selectionMinError = firstFieldError(fieldErrors, "selectionMin");
    const overtimeIntervalMinError = firstFieldError(
        fieldErrors,
        "overtimeIntervalMin",
    );
    const overtimeRateError = firstFieldError(fieldErrors, "overtimeRate");

    let showOvertimeFields = false;
    if (mode === "create" && referencePackage === null) {
        showOvertimeFields = true;
    }

    function handleCloseRequest() {
        if (isSubmitting) {
            return;
        }

        onClose();
    }

    async function savePackage(
        request: () => Promise<ActionResult<PackageRecord>>,
    ) {
        setIsSubmitting(true);

        try {
            const result = await request();
            setIsSubmitting(false);

            if (!result.success) {
                setFormError(result.error);
                if (result.fieldErrors) {
                    setFieldErrors(result.fieldErrors);
                }
                return;
            }

            onSaved(result.data);
        } catch {
            setIsSubmitting(false);
            setFormError("Unable to save the package. Please try again.");
        }
    }

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (isSubmitting) {
            return;
        }

        setFormError(null);
        setFieldErrors({});

        const pricePayload = quoteOnlyNull(price, isQuoteOnly);
        const sessionMinPayload = parseOptionalInteger(sessionMin, isQuoteOnly);

        if (mode === "create") {
            const values = {
                name,
                inclusions,
                isQuoteOnly,
                price: pricePayload,
                maxPax: parseNumberInput(maxPax),
                includedPax: parseNumberInput(includedPax),
                sessionMin: sessionMinPayload,
                selectionMin: parseNumberInput(selectionMin),
                overtimeIntervalMin: parseNumberInput(overtimeIntervalMin),
                overtimeRate,
            };
            const parsed = CreatePackageDTO.safeParse(values);
            if (!parsed.success) {
                setFieldErrors(fieldErrorsFromZod(parsed.error));
                return;
            }

            await savePackage(() => createPackageAction(parsed.data));
            return;
        }

        if (pack === null) {
            return;
        }

        const values = {
            name,
            inclusions,
            isQuoteOnly,
            price: pricePayload,
            maxPax: parseNumberInput(maxPax),
            includedPax: parseNumberInput(includedPax),
            sessionMin: sessionMinPayload,
            selectionMin: parseNumberInput(selectionMin),
        };
        const parsed = UpdatePackageDTO.safeParse(values);
        if (!parsed.success) {
            setFieldErrors(fieldErrorsFromZod(parsed.error));
            return;
        }

        await savePackage(() => updatePackageAction(pack.id, parsed.data));
    }

    let quoteTermsFields = (
        <div className="package-editor-row">
            <div className="field">
                <label htmlFor="package-price">Price (₱)</label>
                <input
                    id="package-price"
                    name="price"
                    type="text"
                    inputMode="decimal"
                    placeholder="0.00"
                    value={price}
                    required
                    disabled={isSubmitting}
                    aria-invalid={priceError !== null}
                    aria-describedby={describedByFor(
                        "package-price-error",
                        priceError,
                    )}
                    onChange={(event) => setPrice(event.target.value)}
                />
                {renderFieldError("package-price-error", priceError)}
            </div>

            <div className="field">
                <label htmlFor="package-session-min">
                    Session length (min)
                </label>
                <input
                    id="package-session-min"
                    name="sessionMin"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    step={1}
                    value={sessionMin}
                    required
                    disabled={isSubmitting}
                    aria-invalid={sessionMinError !== null}
                    aria-describedby={describedByFor(
                        "package-session-min-error",
                        sessionMinError,
                    )}
                    onChange={(event) => setSessionMin(event.target.value)}
                />
                {renderFieldError("package-session-min-error", sessionMinError)}
            </div>
        </div>
    );

    if (isQuoteOnly) {
        quoteTermsFields = (
            <p className="package-editor-note">
                Price and session length are confirmed separately and are not
                stored for this package.
            </p>
        );
    }

    let overtimeFields = null;
    if (showOvertimeFields) {
        overtimeFields = (
            <div className="package-editor-section">
                <div className="package-editor-section-head">
                    <h3>Overtime rule</h3>
                    <p>
                        This rule applies to all packages, including future
                        ones.
                    </p>
                </div>
                <div className="package-editor-row">
                    <div className="field">
                        <label htmlFor="package-overtime-rate">
                            Overtime rate (₱)
                        </label>
                        <input
                            id="package-overtime-rate"
                            name="overtimeRate"
                            type="text"
                            inputMode="decimal"
                            placeholder="150.00"
                            value={overtimeRate}
                            required
                            disabled={isSubmitting}
                            aria-invalid={overtimeRateError !== null}
                            aria-describedby={describedByFor(
                                "package-overtime-rate-error",
                                overtimeRateError,
                            )}
                            onChange={(event) =>
                                setOvertimeRate(event.target.value)
                            }
                        />
                        {renderFieldError(
                            "package-overtime-rate-error",
                            overtimeRateError,
                        )}
                    </div>

                    <div className="field">
                        <label htmlFor="package-overtime-interval">
                            Overtime interval (min)
                        </label>
                        <input
                            id="package-overtime-interval"
                            name="overtimeIntervalMin"
                            type="number"
                            inputMode="numeric"
                            min={1}
                            step={1}
                            placeholder="15"
                            value={overtimeIntervalMin}
                            required
                            disabled={isSubmitting}
                            aria-invalid={overtimeIntervalMinError !== null}
                            aria-describedby={describedByFor(
                                "package-overtime-interval-error",
                                overtimeIntervalMinError,
                            )}
                            onChange={(event) =>
                                setOvertimeIntervalMin(event.target.value)
                            }
                        />
                        {renderFieldError(
                            "package-overtime-interval-error",
                            overtimeIntervalMinError,
                        )}
                    </div>
                </div>
            </div>
        );
    }

    return (
        <ConfirmDialog
            open
            closeDisabled={isSubmitting}
            labelledBy={titleId}
            describedBy={descriptionId}
            onRequestClose={handleCloseRequest}
            backdropClassName="modal-backdrop"
            dialogClassName="package-editor-modal"
        >
            <div className="modal-header">
                <div>
                    <h2 id={titleId}>{dialogTitle(mode)}</h2>
                    <p id={descriptionId}>{dialogSubtitle(mode)}</p>
                </div>
                <button
                    type="button"
                    className="modal-close"
                    aria-label="Close package editor"
                    disabled={isSubmitting}
                    onClick={handleCloseRequest}
                >
                    <Icon name="close" />
                </button>
            </div>

            <form
                className="package-editor-form"
                onSubmit={handleSubmit}
                noValidate
            >
                <div className="modal-content package-editor-content">
                    {renderFormError(formError)}
                    <div className="form-grid">
                        <div className="field">
                            <label htmlFor="package-name">Name</label>
                            <input
                                id="package-name"
                                name="name"
                                type="text"
                                value={name}
                                maxLength={150}
                                required
                                autoFocus
                                disabled={isSubmitting}
                                aria-invalid={nameError !== null}
                                aria-describedby={describedByFor(
                                    "package-name-error",
                                    nameError,
                                )}
                                onChange={(event) =>
                                    setName(event.target.value)
                                }
                            />
                            {renderFieldError("package-name-error", nameError)}
                        </div>

                        <div className="field">
                            <label htmlFor="package-inclusions">
                                Inclusions
                            </label>
                            <textarea
                                id="package-inclusions"
                                name="inclusions"
                                value={inclusions}
                                rows={3}
                                maxLength={5000}
                                required
                                disabled={isSubmitting}
                                aria-invalid={inclusionsError !== null}
                                aria-describedby={describedByFor(
                                    "package-inclusions-error",
                                    inclusionsError,
                                )}
                                onChange={(event) =>
                                    setInclusions(event.target.value)
                                }
                            />
                            <small className="field-hint">
                                Separate inclusions with commas.
                            </small>
                            {renderFieldError(
                                "package-inclusions-error",
                                inclusionsError,
                            )}
                        </div>

                        <div className="package-editor-option">
                            <label
                                className="package-checkbox"
                                htmlFor="package-is-quote-only"
                            >
                                <input
                                    id="package-is-quote-only"
                                    name="isQuoteOnly"
                                    type="checkbox"
                                    checked={isQuoteOnly}
                                    disabled={isSubmitting}
                                    onChange={(event) =>
                                        setIsQuoteOnly(event.target.checked)
                                    }
                                />
                                <span>
                                    <strong>Quote-only package</strong>
                                    <small>
                                        Price and session length are confirmed
                                        separately.
                                    </small>
                                </span>
                            </label>
                            {renderFieldError(
                                "package-is-quote-only-error",
                                isQuoteOnlyError,
                            )}
                        </div>

                        {quoteTermsFields}

                        <div className="package-editor-row">
                            <div className="field">
                                <label htmlFor="package-max-pax">
                                    Maximum guests
                                </label>
                                <input
                                    id="package-max-pax"
                                    name="maxPax"
                                    type="number"
                                    inputMode="numeric"
                                    min={1}
                                    step={1}
                                    value={maxPax}
                                    required
                                    disabled={isSubmitting}
                                    aria-invalid={maxPaxError !== null}
                                    aria-describedby={describedByFor(
                                        "package-max-pax-error",
                                        maxPaxError,
                                    )}
                                    onChange={(event) =>
                                        setMaxPax(event.target.value)
                                    }
                                />
                                {renderFieldError(
                                    "package-max-pax-error",
                                    maxPaxError,
                                )}
                            </div>

                            <div className="field">
                                <label htmlFor="package-included-pax">
                                    Included guests
                                </label>
                                <input
                                    id="package-included-pax"
                                    name="includedPax"
                                    type="number"
                                    inputMode="numeric"
                                    min={1}
                                    step={1}
                                    value={includedPax}
                                    required
                                    disabled={isSubmitting}
                                    aria-invalid={includedPaxError !== null}
                                    aria-describedby={describedByFor(
                                        "package-included-pax-error",
                                        includedPaxError,
                                    )}
                                    onChange={(event) =>
                                        setIncludedPax(event.target.value)
                                    }
                                />
                                {renderFieldError(
                                    "package-included-pax-error",
                                    includedPaxError,
                                )}
                            </div>
                        </div>

                        <div className="field">
                            <label htmlFor="package-selection-min">
                                Selection time (min)
                            </label>
                            <input
                                id="package-selection-min"
                                name="selectionMin"
                                type="number"
                                inputMode="numeric"
                                min={0}
                                step={1}
                                value={selectionMin}
                                required
                                disabled={isSubmitting}
                                aria-invalid={selectionMinError !== null}
                                aria-describedby={describedByFor(
                                    "package-selection-min-error",
                                    selectionMinError,
                                )}
                                onChange={(event) =>
                                    setSelectionMin(event.target.value)
                                }
                            />
                            {renderFieldError(
                                "package-selection-min-error",
                                selectionMinError,
                            )}
                        </div>

                        {overtimeFields}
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
                        {submitLabel(mode, isSubmitting)}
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
        <p className="package-editor-error" role="alert">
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
