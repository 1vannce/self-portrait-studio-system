"use client";

import { useEffect, useState, type MouseEvent } from "react";

import type { AddonRecord } from "@/components/types/front-desk.types";
import EmptyState from "@/components/ui/EmptyState";
import Icon from "@/components/ui/Icons";
import type { ActionResult } from "@/lib/actions";
import { formatPesoAmount } from "@/lib/format";

import {
    deactivateAddonAction,
    getAllAddonsAction,
    updateAddonAction,
} from "../addon.actions";
import AddonEditorDialog from "./AddonEditorDialog";

type AddonsPanelProps = {
    notify: (message: string, undo?: () => void) => void;
};

type EditorState =
    | { mode: "create"; addon: null }
    | { mode: "edit"; addon: AddonRecord };

function sortAddonsByName(items: AddonRecord[]): AddonRecord[] {
    return [...items].sort((left, right) => left.name.localeCompare(right.name));
}

function editorKeyFor(editor: EditorState): string {
    if (editor.mode === "edit") {
        return `edit-${editor.addon.id}`;
    }

    return "create";
}

function statusBadgeClass(isActive: boolean): string {
    if (isActive) {
        return "badge active-badge";
    }

    return "badge inactive-badge";
}

function statusLabel(isActive: boolean): string {
    if (isActive) {
        return "Active";
    }

    return "Inactive";
}

function quantityLabel(allowsQuantity: boolean): string {
    if (allowsQuantity) {
        return "Any";
    }

    return "One only";
}

function toggleLabel(isActive: boolean): string {
    if (isActive) {
        return "Deactivate";
    }

    return "Reactivate";
}

function toggleMenuClass(isActive: boolean): string | undefined {
    if (isActive) {
        return "danger-menu-item";
    }

    return undefined;
}

function closeActionMenu(event: MouseEvent<HTMLButtonElement>) {
    const menu = event.currentTarget.closest("details");
    if (menu) {
        menu.removeAttribute("open");
    }
}

export default function AddonsPanel({ notify }: AddonsPanelProps) {
    const [addons, setAddons] = useState<AddonRecord[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [pendingAddonId, setPendingAddonId] = useState<string | null>(null);
    const [reloadToken, setReloadToken] = useState(0);
    const [editor, setEditor] = useState<EditorState | null>(null);

    useEffect(() => {
        let active = true;

        async function loadAddons() {
            setIsLoading(true);
            setLoadError(null);

            try {
                const result = await getAllAddonsAction();
                if (!active) {
                    return;
                }

                if (result.success) {
                    setAddons(result.data);
                    return;
                }

                setAddons([]);
                setLoadError(result.error);
            } catch {
                if (active) {
                    setAddons([]);
                    setLoadError("Unable to load add-ons. Please try again.");
                }
            } finally {
                if (active) {
                    setIsLoading(false);
                }
            }
        }

        loadAddons();

        return () => {
            active = false;
        };
    }, [reloadToken]);

    async function handleToggle(addon: AddonRecord) {
        if (pendingAddonId !== null) {
            return;
        }

        setPendingAddonId(addon.id);

        let result: ActionResult<AddonRecord>;
        try {
            if (addon.isActive) {
                result = await deactivateAddonAction(addon.id);
            } else {
                result = await updateAddonAction(addon.id, { isActive: true });
            }
        } catch {
            setPendingAddonId(null);
            notify("Unable to update the add-on. Please try again.");
            return;
        }

        setPendingAddonId(null);

        if (!result.success) {
            notify(result.error);
            return;
        }

        const updated = result.data;
        setAddons((items) =>
            items.map((item) => {
                if (item.id !== updated.id) {
                    return item;
                }

                return updated;
            }),
        );

        if (addon.isActive) {
            notify(`${updated.name} deactivated`);
            return;
        }

        notify(`${updated.name} reactivated`);
    }

    function closeEditor() {
        setEditor(null);
    }

    function handleEditorSaved(saved: AddonRecord) {
        if (editor !== null && editor.mode === "edit") {
            setAddons((items) =>
                sortAddonsByName(
                    items.map((item) => {
                        if (item.id !== saved.id) {
                            return item;
                        }

                        return saved;
                    }),
                ),
            );
            notify(`${saved.name} updated`);
        } else {
            setAddons((items) => sortAddonsByName([...items, saved]));
            notify(`${saved.name} added`);
        }

        setEditor(null);
    }

    let addonsContent = (
        <EmptyState
            icon="packages"
            title="No add-ons yet"
            description="Add-ons added to the catalog will appear here for reservation extras."
        />
    );

    if (isLoading) {
        addonsContent = (
            <EmptyState
                icon="packages"
                title="Loading add-ons"
                description="Fetching add-ons from the catalog."
            />
        );
    } else if (loadError) {
        addonsContent = (
            <EmptyState
                icon="packages"
                title="Unable to load add-ons"
                description={loadError}
                action={
                    <button
                        type="button"
                        className="button secondary"
                        onClick={() => setReloadToken((value) => value + 1)}
                    >
                        Try again
                    </button>
                }
            />
        );
    } else if (addons.length > 0) {
        addonsContent = (
            <div className="table-wrap">
                <table className="catalog-table addon-table">
                    <thead>
                        <tr>
                            <th>Add-on</th>
                            <th>Price</th>
                            <th>Quantity</th>
                            <th>Status</th>
                            <th aria-label="Actions" />
                        </tr>
                    </thead>
                    <tbody>
                        {addons.map((item) => (
                            <tr key={item.id}>
                                <td>
                                    <strong>{item.name}</strong>
                                    <small>{item.description}</small>
                                </td>
                                <td>
                                    <span className="catalog-price">
                                        {formatPesoAmount(item.price)}
                                    </span>
                                    <small className="catalog-price-unit">
                                        per {item.unit}
                                    </small>
                                </td>
                                <td>{quantityLabel(item.allowsQuantity)}</td>
                                <td>
                                    <span
                                        className={statusBadgeClass(
                                            item.isActive,
                                        )}
                                    >
                                        {statusLabel(item.isActive)}
                                    </span>
                                </td>
                                <td>
                                    <details className="action-menu">
                                        <summary
                                            aria-label={`Actions for ${item.name}`}
                                        >
                                            ⋯
                                        </summary>
                                        <div>
                                            <button
                                                type="button"
                                                disabled={
                                                    pendingAddonId !== null
                                                }
                                                onClick={(event) => {
                                                    closeActionMenu(event);
                                                    setEditor({
                                                        mode: "edit",
                                                        addon: item,
                                                    });
                                                }}
                                            >
                                                Edit
                                            </button>
                                            <button
                                                type="button"
                                                className={toggleMenuClass(
                                                    item.isActive,
                                                )}
                                                disabled={
                                                    pendingAddonId !== null
                                                }
                                                onClick={(event) => {
                                                    closeActionMenu(event);
                                                    handleToggle(item);
                                                }}
                                            >
                                                {toggleLabel(item.isActive)}
                                            </button>
                                        </div>
                                    </details>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        );
    }

    let editorDialog = null;
    if (editor !== null) {
        editorDialog = (
            <AddonEditorDialog
                key={editorKeyFor(editor)}
                mode={editor.mode}
                addon={editor.addon}
                onClose={closeEditor}
                onSaved={handleEditorSaved}
            />
        );
    }

    return (
        <>
            <section className="page-card card catalog-card addon-card">
                <header className="page-card-head">
                    <div>
                        <h2>Add-ons</h2>
                        <p>Optional extras available at the front desk.</p>
                    </div>
                    <button
                        type="button"
                        className="table-button catalog-add"
                        disabled={pendingAddonId !== null}
                        onClick={() =>
                            setEditor({ mode: "create", addon: null })
                        }
                    >
                        <Icon name="plus" />
                        Add add-on
                    </button>
                </header>
                {addonsContent}
            </section>
            {editorDialog}
        </>
    );
}
