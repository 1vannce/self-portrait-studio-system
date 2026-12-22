"use client";

import { useId, type ReactNode } from "react";

import ConfirmDialog from "./ConfirmDialog";
import Icon from "./Icons";

type ModalProps = {
    title: string;
    description?: string;
    /** While true the dialog cannot be closed, such as during a save. */
    busy: boolean;
    onClose: () => void;
    children: ReactNode;
};

/** The workspace dialog: a title, a close button, and the caller's content. */
export default function Modal({
    title,
    description,
    busy,
    onClose,
    children,
}: ModalProps) {
    const id = useId();
    const titleId = `${id}-title`;

    let descriptionId: string | undefined;
    let descriptionText = null;
    if (description) {
        descriptionId = `${id}-description`;
        descriptionText = <p id={descriptionId}>{description}</p>;
    }

    return (
        <ConfirmDialog
            open
            closeDisabled={busy}
            labelledBy={titleId}
            describedBy={descriptionId}
            onRequestClose={onClose}
            backdropClassName="modal-backdrop"
            dialogClassName="addon-editor-modal"
        >
            <div className="modal-header">
                <div>
                    <h2 id={titleId}>{title}</h2>
                    {descriptionText}
                </div>
                <button
                    type="button"
                    className="modal-close"
                    aria-label="Close"
                    disabled={busy}
                    onClick={onClose}
                >
                    <Icon name="close" />
                </button>
            </div>
            {children}
        </ConfirmDialog>
    );
}

/** An error at the top of a form, or nothing. */
export function FormError({ message }: { message: string | null }) {
    if (message === null) {
        return null;
    }
    return (
        <p className="addon-editor-error" role="alert">
            {message}
        </p>
    );
}
