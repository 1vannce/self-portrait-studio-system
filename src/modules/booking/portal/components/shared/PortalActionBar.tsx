"use client";

import { ArrowRight, ExternalLink, LoaderCircle } from "lucide-react";
import type { ReactNode } from "react";

import ClientPortal from "@/components/ui/ClientPortal";

import { cx } from "../../portal.utils";
import styles from "../../portal.module.css";

/**
 * Fixed bottom action bar shared by portal steps. It renders through a client
 * portal on document.body so fixed positioning is not affected by transformed
 * screen wrappers, and so it skips server rendering.
 */
type PortalActionBarProps = {
    label?: string;
    value?: string;
    hint?: string;
    actionLabel?: string;
    disabled?: boolean;
    loading?: boolean;
    onClick?: () => void;
    href?: string;
};

export default function PortalActionBar({
    label,
    value,
    hint,
    actionLabel = "Continue",
    disabled = false,
    loading = false,
    onClick,
    href,
}: PortalActionBarProps) {
    const hasSummary = value !== undefined;
    const innerClass = cx(styles.bottomInner, hasSummary && styles.bottomInnerSummary);

    return (
        <ClientPortal>
            <div className={styles.bottomBar}>
                <div className={innerClass}>
                    {renderSummary(label, value)}
                    {renderHint(hint)}
                    {renderAction({
                        actionLabel,
                        disabled,
                        loading,
                        onClick,
                        href,
                    })}
                </div>
            </div>
        </ClientPortal>
    );
}

function renderSummary(label: string | undefined, value: string | undefined) {
    if (value === undefined) {
        return null;
    }

    return (
        <span className={styles.bottomSummary}>
            <small>{label ?? "Selected"}</small>
            <strong>{value}</strong>
        </span>
    );
}

function renderHint(hint: string | undefined) {
    if (!hint) {
        return null;
    }

    return <span className={styles.actionHint}>{hint}</span>;
}

type ActionInput = {
    actionLabel: string;
    disabled: boolean;
    loading: boolean;
    onClick?: () => void;
    href?: string;
};

function renderAction(input: ActionInput) {
    if (input.href) {
        return (
            <a
                className={styles.primaryButton}
                href={input.href}
                target="_blank"
                rel="noreferrer"
            >
                {input.actionLabel}
                <ExternalLink size={18} />
            </a>
        );
    }

    return (
        <button
            type="button"
            className={styles.primaryButton}
            disabled={input.disabled || input.loading}
            onClick={input.onClick}
            aria-busy={input.loading}
        >
            {renderButtonContent(input.loading, input.actionLabel)}
        </button>
    );
}

function renderButtonContent(loading: boolean, actionLabel: string): ReactNode {
    if (loading) {
        return (
            <>
                <LoaderCircle className={styles.spinner} size={18} />
                Processing…
            </>
        );
    }

    return (
        <>
            {actionLabel}
            <ArrowRight size={18} />
        </>
    );
}
