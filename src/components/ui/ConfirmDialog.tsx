"use client";

import { useEffect, useRef, type ReactNode } from "react";

import ClientPortal from "./ClientPortal";

/**
 * Generic accessible dialog shell: portals to body, traps focus, closes on
 * Escape or backdrop click, and restores focus and scroll state. Styles are
 * supplied by the caller so this primitive stays domain-agnostic.
 */
type ConfirmDialogProps = {
    open: boolean;
    closing?: boolean;
    closeDisabled?: boolean;
    labelledBy: string;
    describedBy?: string;
    onRequestClose: () => void;
    backdropClassName?: string;
    closingClassName?: string;
    dialogClassName?: string;
    children: ReactNode;
};

function joinClasses(...values: Array<string | false | undefined>): string {
    return values.filter(Boolean).join(" ");
}

export default function ConfirmDialog({
    open,
    closing = false,
    closeDisabled = false,
    labelledBy,
    describedBy,
    onRequestClose,
    backdropClassName,
    closingClassName,
    dialogClassName,
    children,
}: ConfirmDialogProps) {
    const dialogRef = useRef<HTMLElement>(null);
    const onRequestCloseRef = useRef(onRequestClose);

    useEffect(() => {
        onRequestCloseRef.current = onRequestClose;
    }, [onRequestClose]);

    useEffect(() => {
        if (!open) {
            return;
        }

        const previousOverflow = document.body.style.overflow;
        const previousFocus = document.activeElement;
        document.body.style.overflow = "hidden";

        function handleKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape" && !closeDisabled) {
                onRequestCloseRef.current();
                return;
            }

            if (event.key !== "Tab") {
                return;
            }

            const dialog = dialogRef.current;
            if (!dialog) {
                return;
            }

            const focusable = Array.from(
                dialog.querySelectorAll<HTMLElement>(
                    'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
                ),
            );
            if (focusable.length === 0) {
                return;
            }

            const first = focusable[0];
            const last = focusable[focusable.length - 1];

            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
                return;
            }

            if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        }

        document.addEventListener("keydown", handleKeyDown);
        return () => {
            document.removeEventListener("keydown", handleKeyDown);
            document.body.style.overflow = previousOverflow;
            if (previousFocus instanceof HTMLElement) {
                previousFocus.focus();
            }
        };
    }, [open, closeDisabled]);

    if (!open) {
        return null;
    }

    let closingClass: string | undefined;
    if (closing) {
        closingClass = closingClassName;
    }

    const backdropClass = joinClasses(backdropClassName, closingClass);
    const dialogClass = joinClasses(dialogClassName, closingClass);

    return (
        <ClientPortal>
            <div
                className={backdropClass}
                role="presentation"
                onMouseDown={(event) => {
                    if (event.target !== event.currentTarget) {
                        return;
                    }
                    if (!closeDisabled) {
                        onRequestClose();
                    }
                }}
            >
                <section
                    ref={dialogRef}
                    className={dialogClass}
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby={labelledBy}
                    aria-describedby={describedBy}
                >
                    {children}
                </section>
            </div>
        </ClientPortal>
    );
}
