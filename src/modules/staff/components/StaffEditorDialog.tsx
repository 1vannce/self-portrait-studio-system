"use client";

import { useState, type FormEvent } from "react";
import type { ZodError } from "zod";

import type { StaffRecord } from "@/components/types/front-desk.types";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import Icon from "@/components/ui/Icons";
import type { ActionResult } from "@/lib/actions";
import { CreateStaffDTO, UpdateStaffDTO } from "@/schemas";

import { createStaffAction, updateStaffAction } from "../staff.actions";

type StaffEditorDialogProps = {
    /** The account to edit, or null to create one. */
    member: StaffRecord | null;
    /** An admin cannot change their own role here. */
    isSelf: boolean;
    onClose: () => void;
    onSaved: (member: StaffRecord) => void;
};

type FieldErrors = Record<string, string[]>;

const titleId = "staff-editor-title";
const descriptionId = "staff-editor-description";

const editorCopy = {
    create: {
        title: "Add staff account",
        description:
            "They sign in with this email and password. Share the password with them in person.",
        submit: "Add staff account",
    },
    edit: {
        title: "Edit staff account",
        description: "Changing the email also changes the one they sign in with.",
        submit: "Save changes",
    },
};

function toFieldErrors(error: ZodError): FieldErrors {
    const fieldErrors: FieldErrors = {};
    for (const issue of error.issues) {
        const field = String(issue.path[0] ?? "form");
        const messages = fieldErrors[field] ?? [];
        messages.push(issue.message);
        fieldErrors[field] = messages;
    }
    return fieldErrors;
}

export default function StaffEditorDialog({
    member,
    isSelf,
    onClose,
    onSaved,
}: StaffEditorDialogProps) {
    const [fullName, setFullName] = useState(member?.fullName ?? "");
    const [email, setEmail] = useState(member?.email ?? "");
    const [role, setRole] = useState<StaffRecord["role"]>(
        member?.role ?? "staff",
    );
    const [password, setPassword] = useState("");
    const [saving, setSaving] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);
    const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

    let copy = editorCopy.create;
    if (member) {
        copy = editorCopy.edit;
    }

    function requestClose() {
        if (!saving) {
            onClose();
        }
    }

    async function save(request: () => Promise<ActionResult<StaffRecord>>) {
        setSaving(true);
        try {
            const result = await request();
            if (result.success) {
                onSaved(result.data);
                return;
            }
            setFormError(result.error);
            setFieldErrors(result.fieldErrors ?? {});
        } catch {
            setFormError("Unable to save the staff account. Please try again.");
        }
        setSaving(false);
    }

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (saving) {
            return;
        }
        setFormError(null);
        setFieldErrors({});

        const details = { fullName, email: email.trim(), role };
        if (!member) {
            const parsed = CreateStaffDTO.safeParse({ ...details, password });
            if (!parsed.success) {
                setFieldErrors(toFieldErrors(parsed.error));
                return;
            }
            await save(() => createStaffAction(parsed.data));
            return;
        }

        const parsed = UpdateStaffDTO.safeParse(details);
        if (!parsed.success) {
            setFieldErrors(toFieldErrors(parsed.error));
            return;
        }
        await save(() => updateStaffAction(member.id, parsed.data));
    }

    let passwordField = null;
    if (!member) {
        passwordField = (
            <div className="field">
                <label htmlFor="staff-password">Password</label>
                <input
                    id="staff-password"
                    type="password"
                    autoComplete="new-password"
                    value={password}
                    disabled={saving}
                    aria-invalid={fieldErrors.password !== undefined}
                    aria-describedby="staff-password-note"
                    onChange={(event) => setPassword(event.target.value)}
                />
                <FieldNote
                    id="staff-password-note"
                    errors={fieldErrors.password}
                    hint="At least 12 characters."
                />
            </div>
        );
    }

    let roleHint = "Admins also manage packages, add-ons, and staff.";
    if (isSelf) {
        roleHint = "Ask another admin to change your role.";
    }

    let submitText = copy.submit;
    if (saving) {
        submitText = "Saving…";
    }

    let errorMessage = null;
    if (formError) {
        errorMessage = (
            <p className="addon-editor-error" role="alert">
                {formError}
            </p>
        );
    }

    return (
        <ConfirmDialog
            open
            closeDisabled={saving}
            labelledBy={titleId}
            describedBy={descriptionId}
            onRequestClose={requestClose}
            backdropClassName="modal-backdrop"
            dialogClassName="addon-editor-modal"
        >
            <div className="modal-header">
                <div>
                    <h2 id={titleId}>{copy.title}</h2>
                    <p id={descriptionId}>{copy.description}</p>
                </div>
                <button
                    type="button"
                    className="modal-close"
                    aria-label="Close staff editor"
                    disabled={saving}
                    onClick={requestClose}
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
                    {errorMessage}
                    <div className="form-grid">
                        <div className="field">
                            <label htmlFor="staff-name">Full name</label>
                            <input
                                id="staff-name"
                                type="text"
                                autoComplete="off"
                                autoFocus
                                maxLength={150}
                                value={fullName}
                                disabled={saving}
                                aria-invalid={fieldErrors.fullName !== undefined}
                                aria-describedby="staff-name-note"
                                onChange={(event) =>
                                    setFullName(event.target.value)
                                }
                            />
                            <FieldNote
                                id="staff-name-note"
                                errors={fieldErrors.fullName}
                            />
                        </div>
                        <div className="field">
                            <label htmlFor="staff-email">Email</label>
                            <input
                                id="staff-email"
                                type="email"
                                autoComplete="off"
                                maxLength={254}
                                value={email}
                                disabled={saving}
                                aria-invalid={fieldErrors.email !== undefined}
                                aria-describedby="staff-email-note"
                                onChange={(event) =>
                                    setEmail(event.target.value)
                                }
                            />
                            <FieldNote
                                id="staff-email-note"
                                errors={fieldErrors.email}
                            />
                        </div>
                        <div className="field">
                            <label htmlFor="staff-role">Role</label>
                            <select
                                id="staff-role"
                                value={role}
                                disabled={saving || isSelf}
                                aria-describedby="staff-role-note"
                                onChange={(event) => {
                                    if (event.target.value === "admin") {
                                        setRole("admin");
                                        return;
                                    }
                                    setRole("staff");
                                }}
                            >
                                <option value="staff">Staff</option>
                                <option value="admin">Admin</option>
                            </select>
                            <FieldNote
                                id="staff-role-note"
                                errors={fieldErrors.role}
                                hint={roleHint}
                            />
                        </div>
                        {passwordField}
                    </div>
                </div>
                <div className="modal-footer">
                    <button
                        type="button"
                        className="button secondary"
                        disabled={saving}
                        onClick={requestClose}
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        className="button primary"
                        disabled={saving}
                        aria-busy={saving}
                    >
                        {submitText}
                    </button>
                </div>
            </form>
        </ConfirmDialog>
    );
}

type FieldNoteProps = { id: string; errors?: string[]; hint?: string };

/** The field's error when there is one, otherwise its hint. */
function FieldNote({ id, errors, hint }: FieldNoteProps) {
    if (errors) {
        return (
            <p className="field-error" id={id}>
                {errors[0]}
            </p>
        );
    }
    if (hint) {
        return (
            <p className="field-hint" id={id}>
                {hint}
            </p>
        );
    }
    return null;
}
