"use client";

import { useEffect, useState, type MouseEvent } from "react";

import type { PackageRecord } from "@/components/types/front-desk.types";
import EmptyState from "@/components/ui/EmptyState";
import Icon from "@/components/ui/Icons";
import type { ActionResult } from "@/lib/actions";
import { formatPesoAmount } from "@/lib/format";

import {
    deactivatePackageAction,
    getAllPackagesAction,
    updatePackageAction,
} from "../package.actions";
import PackageEditorDialog from "./PackageEditorDialog";
import PackageOvertimeDialog from "./PackageOvertimeDialog";

type PackagesPanelProps = {
    notify: (message: string, undo?: () => void) => void;
};

type EditorState =
    | { mode: "create"; pack: null }
    | { mode: "edit"; pack: PackageRecord };

function sortPackagesByName(items: PackageRecord[]): PackageRecord[] {
    return [...items].sort((left, right) => left.name.localeCompare(right.name));
}

function editorKeyFor(editor: EditorState): string {
    if (editor.mode === "edit") {
        return `edit-${editor.pack.id}`;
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

function packagePriceLabel(item: PackageRecord): string {
    if (item.isQuoteOnly) {
        return "By quote";
    }

    if (item.price) {
        return formatPesoAmount(item.price);
    }

    return "—";
}

function packageShootLabel(item: PackageRecord): string {
    if (item.isQuoteOnly) {
        return "Custom shoot";
    }

    return `${item.sessionMin} min shoot`;
}

function packageSelectionLabel(item: PackageRecord): string {
    if (item.isQuoteOnly) {
        return "Custom selection";
    }

    return `${item.selectionMin} min selection`;
}

function packageOvertimeLabel(item: PackageRecord): string {
    return `${formatPesoAmount(item.overtimeRate)} / ${item.overtimeIntervalMin} min overtime`;
}

function inclusionParts(inclusions: string): string[] {
    return inclusions
        .split(",")
        .map((part) => part.trim())
        .filter((part) => part.length > 0);
}

function closeActionMenu(event: MouseEvent<HTMLButtonElement>) {
    const menu = event.currentTarget.closest("details");
    if (menu) {
        menu.removeAttribute("open");
    }
}

export default function PackagesPanel({ notify }: PackagesPanelProps) {
    const [packages, setPackages] = useState<PackageRecord[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [pendingPackageId, setPendingPackageId] = useState<string | null>(
        null,
    );
    const [reloadToken, setReloadToken] = useState(0);
    const [editor, setEditor] = useState<EditorState | null>(null);
    const [overtimeEditorOpen, setOvertimeEditorOpen] = useState(false);

    useEffect(() => {
        let active = true;

        async function loadPackages() {
            setIsLoading(true);
            setLoadError(null);

            try {
                const result = await getAllPackagesAction();
                if (!active) {
                    return;
                }

                if (result.success) {
                    setPackages(result.data);
                    return;
                }

                setPackages([]);
                setLoadError(result.error);
            } catch {
                if (active) {
                    setPackages([]);
                    setLoadError("Unable to load packages. Please try again.");
                }
            } finally {
                if (active) {
                    setIsLoading(false);
                }
            }
        }

        loadPackages();

        return () => {
            active = false;
        };
    }, [reloadToken]);

    async function handleToggle(pack: PackageRecord) {
        if (pendingPackageId !== null) {
            return;
        }

        setPendingPackageId(pack.id);

        let result: ActionResult<PackageRecord>;
        try {
            if (pack.isActive) {
                result = await deactivatePackageAction(pack.id);
            } else {
                result = await updatePackageAction(pack.id, { isActive: true });
            }
        } catch {
            setPendingPackageId(null);
            notify("Unable to update the package. Please try again.");
            return;
        }

        setPendingPackageId(null);

        if (!result.success) {
            notify(result.error);
            return;
        }

        const updated = result.data;
        setPackages((items) =>
            items.map((item) => {
                if (item.id !== updated.id) {
                    return item;
                }

                return updated;
            }),
        );

        if (pack.isActive) {
            notify(`${updated.name} deactivated`);
            return;
        }

        notify(`${updated.name} reactivated`);
    }

    function closeEditor() {
        setEditor(null);
    }

    function handleEditorSaved(saved: PackageRecord) {
        if (editor !== null && editor.mode === "edit") {
            setPackages((items) =>
                sortPackagesByName(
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
            setPackages((items) => sortPackagesByName([...items, saved]));
            notify(`${saved.name} added`);
        }

        setEditor(null);
    }

    function closeOvertimeEditor() {
        setOvertimeEditorOpen(false);
    }

    function handleOvertimeSaved(updatedPackages: PackageRecord[]) {
        setPackages(sortPackagesByName(updatedPackages));
        setOvertimeEditorOpen(false);
        notify("Overtime rule updated");
    }

    let packagesContent = (
        <EmptyState
            icon="packages"
            title="No packages yet"
            description="Packages added to the catalog will appear here and become available for booking."
        />
    );

    if (isLoading) {
        packagesContent = (
            <EmptyState
                icon="packages"
                title="Loading packages"
                description="Fetching packages from the catalog."
            />
        );
    } else if (loadError) {
        packagesContent = (
            <EmptyState
                icon="packages"
                title="Unable to load packages"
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
    } else if (packages.length > 0) {
        packagesContent = (
            <div className="table-wrap">
                <table className="catalog-table">
                    <thead>
                        <tr>
                            <th>Package</th>
                            <th>Inclusions &amp; Timing</th>
                            <th>Status</th>
                            <th aria-label="Actions" />
                        </tr>
                    </thead>
                    <tbody>
                        {packages.map((item) => (
                            <tr key={item.id}>
                                <td>
                                    <strong>{item.name}</strong>
                                    <span className="catalog-price">
                                        {packagePriceLabel(item)}
                                    </span>
                                </td>
                                <td>
                                    <div className="package-inclusions">
                                        {inclusionParts(item.inclusions).map(
                                            (part) => (
                                                <span key={part}>{part}</span>
                                            ),
                                        )}
                                    </div>
                                    <div className="timing-chips">
                                        <span>
                                            <Icon name="clock" />
                                            {packageShootLabel(item)}
                                        </span>
                                        <span>
                                            <Icon name="check" />
                                            {packageSelectionLabel(item)}
                                        </span>
                                        <span>
                                            <Icon name="clock" />
                                            {packageOvertimeLabel(item)}
                                        </span>
                                    </div>
                                </td>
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
                                                    pendingPackageId !== null
                                                }
                                                onClick={(event) => {
                                                    closeActionMenu(event);
                                                    setEditor({
                                                        mode: "edit",
                                                        pack: item,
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
                                                    pendingPackageId !== null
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

    let referencePackage: PackageRecord | null = null;
    if (packages.length > 0) {
        referencePackage = packages[0];
    }

    let overtimeRule = null;
    if (!isLoading && !loadError && referencePackage !== null) {
        const rulePackage = referencePackage;
        overtimeRule = (
            <footer className="overtime-rule">
                <div>
                    <Icon name="clock" />
                    <p>
                        <strong>Overtime rule</strong>
                        <span>
                            Sessions that run past their time are charged{" "}
                            {formatPesoAmount(rulePackage.overtimeRate)} for
                            every {rulePackage.overtimeIntervalMin} minutes.
                        </span>
                    </p>
                </div>
                <button
                    type="button"
                    aria-label="Edit overtime rule"
                    disabled={pendingPackageId !== null}
                    onClick={() => setOvertimeEditorOpen(true)}
                >
                    Edit
                </button>
            </footer>
        );
    }

    let editorDialog = null;
    if (editor !== null) {
        editorDialog = (
            <PackageEditorDialog
                key={editorKeyFor(editor)}
                mode={editor.mode}
                pack={editor.pack}
                referencePackage={referencePackage}
                onClose={closeEditor}
                onSaved={handleEditorSaved}
            />
        );
    }

    let overtimeDialog = null;
    if (overtimeEditorOpen && referencePackage !== null) {
        overtimeDialog = (
            <PackageOvertimeDialog
                currentRule={{
                    overtimeRate: referencePackage.overtimeRate,
                    overtimeIntervalMin: referencePackage.overtimeIntervalMin,
                }}
                onClose={closeOvertimeEditor}
                onSaved={handleOvertimeSaved}
            />
        );
    }

    return (
        <>
            <section className="page-card card catalog-card package-card">
                <header className="page-card-head">
                    <div>
                        <h2>Packages</h2>
                        <p>Studio session formats and inclusions.</p>
                    </div>
                    <button
                        type="button"
                        className="table-button catalog-add"
                        disabled={pendingPackageId !== null}
                        onClick={() =>
                            setEditor({ mode: "create", pack: null })
                        }
                    >
                        <Icon name="plus" />
                        Add package
                    </button>
                </header>
                {packagesContent}
                {overtimeRule}
            </section>
            {editorDialog}
            {overtimeDialog}
        </>
    );
}
