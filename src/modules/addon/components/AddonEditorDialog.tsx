"use client";

import { useState, type FormEvent } from "react";
import type { ZodError } from "zod";

import ConfirmDialog from "@/components/ui/ConfirmDialog";
import Icon from "@/components/ui/Icons";
import type { AddonRecord } from "@/components/types/front-desk.types";
import type { ActionResult } from "@/lib/actions";
import { CreateAddonDTO, UpdateAddonDTO } from "@/schemas";

import { createAddonAction, updateAddonAction } from "../addon.actions";

type AddonEditorDialogProps = {
    mode: "create" | "edit";
    addon: AddonRecord | null;
    onClose: () => void;
    onSaved: (addon: AddonRecord) => void;
};

const titleId = "addon-editor-title";
const descriptionId = "addon-editor-description";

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

function dialogTitle(mode: AddonEditorDialogProps["mode"]): string {
    if (mode === "edit") {
        return "Edit add-on";
    }

    return "Add add-on";
}

function dialogSubtitle(mode: AddonEditorDialogProps["mode"]): string {
    if (mode === "edit") {
        return "Update this add-on's details. Use the row menu to change its status.";
    }

    return "Create an optional extra for reservations.";
}

function submitLabel(
    mode: AddonEditorDialogProps["mode"],
    isSubmitting: boolean,
): string {
    if (isSubmitting) {
        return "Saving…";
    }

    if (mode === "edit") {
        return "Save changes";
    }

    return "Add add-on";
}

function describedByFor(errorId: string, message: string | null) {
    if (message !== null) {
        return errorId;
    }

    return undefined;
}

export default function AddonEditorDialog({
    mode,
    addon,
    onClose,
    onSaved,
}: AddonEditorDialogProps) {
    const [name, setName] = useState(addon?.name ?? "");
    const [description, setDescription] = useState(addon?.description ?? "");
    const [price, setPrice] = useState(addon?.price ?? "");
    const [unit, setUnit] = useState(addon?.unit ?? "");
    const [allowsQuantity, setAllowsQuantity] = useState(
        addon?.allowsQuantity ?? false,
    );
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);
    const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>(
        {},
    );

    const nameError = firstFieldError(fieldErrors, "name");
    const descriptionError = firstFieldError(fieldErrors, "description");
    const priceError = firstFieldError(fieldErrors, "price");
    const unitError = firstFieldError(fieldErrors, "unit");
    const allowsQuantityError = firstFieldError(fieldErrors, "allowsQuantity");

    function handleCloseRequest() {
        if (isSubmitting) {
            return;
        }

        onClose();
    }

    async function saveAddon(
        request: () => Promise<ActionResult<AddonRecord>>,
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
            setFormError("Unable to save the add-on. Please try again.");
        }
    }

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (isSubmitting) {
            return;
        }

        setFormError(null);
        setFieldErrors({});

        const values = {
            name,
            description,
            price,
            unit,
            allowsQuantity,
        };

        if (mode === "create") {
            const parsed = CreateAddonDTO.safeParse(values);
            if (!parsed.success) {
                setFieldErrors(fieldErrorsFromZod(parsed.error));
                return;
            }

            await saveAddon(() => createAddonAction(parsed.data));
            return;
        }

        if (addon === null) {
            return;
        }

        const parsed = UpdateAddonDTO.safeParse(values);
        if (!parsed.success) {
            setFieldErrors(fieldErrorsFromZod(parsed.error));
            return;
        }

        await saveAddon(() => updateAddonAction(addon.id, parsed.data));
    }

    return (
        <ConfirmDialog
            open
            closeDisabled={isSubmitting}
            labelledBy={titleId}
            describedBy={descriptionId}
            onRequestClose={handleCloseRequest}
            backdropClassName="modal-backdrop"
            dialogClassName="addon-editor-modal"
        >
            <div className="modal-header">
                <div>
                    <h2 id={titleId}>{dialogTitle(mode)}</h2>
                    <p id={descriptionId}>{dialogSubtitle(mode)}</p>
                </div>
                <button
                    type="button"
                    className="modal-close"
                    aria-label="Close add-on editor"
                    disabled={isSubmitting}
                    onClick={handleCloseRequest}
                >
                    <Icon name="close" />
                </button>
            </div>

            <form
                className="addon-editor-form"
                onSubmit={handleSubmit}
                noValidate
            >
                <div className="modal-content addon-editor-content">
                    {renderFormError(formError)}
                    <div className="form-grid">
                        <div className="field">
                            <label htmlFor="addon-name">Name</label>
                            <input
                                id="addon-name"
                                name="name"
                                type="text"
                                value={name}
                                maxLength={150}
                                required
                                autoFocus
                                disabled={isSubmitting}
                                aria-invalid={nameError !== null}
                                aria-describedby={describedByFor(
                                    "addon-name-error",
                                    nameError,
                                )}
                                onChange={(event) =>
                                    setName(event.target.value)
                                }
                            />
                            {renderFieldError("addon-name-error", nameError)}
                        </div>

                        <div className="field">
                            <label htmlFor="addon-description">
                                Description
                            </label>
                            <textarea
                                id="addon-description"
                                name="description"
                                value={description}
                                rows={4}
                                maxLength={2000}
                                required
                                disabled={isSubmitting}
                                aria-invalid={descriptionError !== null}
                                aria-describedby={describedByFor(
                                    "addon-description-error",
                                    descriptionError,
                                )}
                                onChange={(event) =>
                                    setDescription(event.target.value)
                                }
                            />
                            {renderFieldError(
                                "addon-description-error",
                                descriptionError,
                            )}
                        </div>

                        <div className="addon-editor-row">
                            <div className="field">
                                <label htmlFor="addon-price">Price (₱)</label>
                                <input
                                    id="addon-price"
                                    name="price"
                                    type="text"
                                    inputMode="decimal"
                                    placeholder="0.00"
                                    value={price}
                                    required
                                    disabled={isSubmitting}
                                    aria-invalid={priceError !== null}
                                    aria-describedby={describedByFor(
                                        "addon-price-error",
                                        priceError,
                                    )}
                                    onChange={(event) =>
                                        setPrice(event.target.value)
                                    }
                                />
                                {renderFieldError(
                                    "addon-price-error",
                                    priceError,
                                )}
                            </div>

                            <div className="field">
                                <label htmlFor="addon-unit">Unit</label>
                                <input
                                    id="addon-unit"
                                    name="unit"
                                    type="text"
                                    placeholder="piece"
                                    value={unit}
                                    maxLength={50}
                                    required
                                    disabled={isSubmitting}
                                    aria-invalid={unitError !== null}
                                    aria-describedby={describedByFor(
                                        "addon-unit-error",
                                        unitError,
                                    )}
                                    onChange={(event) =>
                                        setUnit(event.target.value)
                                    }
                                />
                                {renderFieldError(
                                    "addon-unit-error",
                                    unitError,
                                )}
                            </div>
                        </div>

                        <div className="addon-quantity-field">
                            <label
                                className="addon-checkbox"
                                htmlFor="addon-allows-quantity"
                            >
                                <input
                                    id="addon-allows-quantity"
                                    name="allowsQuantity"
                                    type="checkbox"
                                    checked={allowsQuantity}
                                    disabled={isSubmitting}
                                    onChange={(event) =>
                                        setAllowsQuantity(event.target.checked)
                                    }
                                />
                                <span>
                                    <strong>Allow quantities</strong>
                                    <small>
                                        Customers can request more than one of
                                        this add-on.
                                    </small>
                                </span>
                            </label>
                            {renderFieldError(
                                "addon-allows-quantity-error",
                                allowsQuantityError,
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
        <p className="addon-editor-error" role="alert">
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
