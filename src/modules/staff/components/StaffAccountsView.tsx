"use client";

import { useEffect, useState, type ReactNode } from "react";

import { useFrontDesk } from "@/components/shell/useFrontDesk";
import type { StaffRecord } from "@/components/types/front-desk.types";
import EmptyState from "@/components/ui/EmptyState";
import Icon from "@/components/ui/Icons";
import Skeleton from "@/components/ui/Skeleton";
import type { ActionResult } from "@/lib/actions";

import {
    deactivateStaffAction,
    getAllStaffAction,
    updateStaffAction,
} from "../staff.actions";
import StaffEditorDialog from "./StaffEditorDialog";

const skeletonRowKeys = Array.from(
    { length: 5 },
    (_, index) => `staff-skeleton-${index}`,
);

function roleLabel(role: StaffRecord["role"]): string {
    if (role === "admin") {
        return "Admin";
    }

    return "Staff";
}

function activeBadgeClass(isActive: boolean): string {
    if (isActive) {
        return "badge active-badge";
    }

    return "badge inactive-badge";
}

function activeLabel(isActive: boolean): string {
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

/** `member` is null while creating a new account. */
type EditorState = { member: StaffRecord | null };

function StaffTableSkeleton() {
    return (
        <div className="table-wrap staff-skeleton" aria-hidden="true">
            <table className="staff-table">
                <thead>
                    <tr>
                        <th>Name</th>
                        <th>Email</th>
                        <th>Role</th>
                        <th>Status</th>
                        <th>Action</th>
                    </tr>
                </thead>
                <tbody>
                    {skeletonRowKeys.map((rowKey) => (
                        <tr key={rowKey}>
                            <td>
                                <Skeleton
                                    style={{ width: "72%", height: 12 }}
                                />
                                <Skeleton
                                    style={{
                                        width: "32%",
                                        height: 9,
                                        marginTop: 7,
                                    }}
                                />
                            </td>
                            <td>
                                <Skeleton
                                    style={{ width: "86%", height: 12 }}
                                />
                            </td>
                            <td>
                                <Skeleton
                                    style={{ width: "52%", height: 12 }}
                                />
                            </td>
                            <td>
                                <Skeleton
                                    style={{
                                        width: 72,
                                        height: 24,
                                        borderRadius: 999,
                                    }}
                                />
                            </td>
                            <td>
                                <Skeleton
                                    style={{
                                        width: 84,
                                        height: 32,
                                        borderRadius: 8,
                                    }}
                                />
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

export default function StaffAccountsView() {
    const state = useFrontDesk();
    const role = state.role;
    const shellLoading = state.isLoading;
    const signedIn = state.signedIn;
    const signedInId = state.staffId;
    const notify = state.notify;

    const [staff, setStaff] = useState<StaffRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [pendingStaffId, setPendingStaffId] = useState<string | null>(null);
    const [reloadToken, setReloadToken] = useState(0);
    const [editor, setEditor] = useState<EditorState | null>(null);

    useEffect(() => {
        if (role !== "Admin" || shellLoading) {
            return;
        }

        let active = true;

        async function loadStaff() {
            setLoading(true);
            setLoadError(null);

            try {
                const result = await getAllStaffAction();
                if (!active) {
                    return;
                }

                if (result.success) {
                    setStaff(result.data);
                    return;
                }

                setStaff([]);
                setLoadError(result.error);
            } catch {
                if (active) {
                    setStaff([]);
                    setLoadError(
                        "Unable to load staff accounts. Please try again.",
                    );
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        }

        void loadStaff();

        return () => {
            active = false;
        };
    }, [reloadToken, role, shellLoading]);

    if (role !== "Admin") {
        return null;
    }

    function retryLoad() {
        setLoadError(null);
        setLoading(true);
        setReloadToken((value) => value + 1);
    }

    async function handleToggle(member: StaffRecord) {
        if (pendingStaffId !== null) {
            return;
        }

        setPendingStaffId(member.id);

        let result: ActionResult<StaffRecord>;
        try {
            if (member.isActive) {
                result = await deactivateStaffAction(member.id);
            } else {
                result = await updateStaffAction(member.id, { isActive: true });
            }
        } catch {
            setPendingStaffId(null);
            notify("Unable to update the staff account. Please try again.");
            return;
        }

        setPendingStaffId(null);

        if (!result.success) {
            notify(result.error);
            return;
        }

        const updated = result.data;
        setStaff((items) =>
            items.map((item) => {
                if (item.id !== updated.id) {
                    return item;
                }

                return updated;
            }),
        );

        if (member.isActive) {
            notify(`${updated.fullName} deactivated`);
            return;
        }

        notify(`${updated.fullName} reactivated`);
    }

    function handleSaved(saved: StaffRecord) {
        const isNew = !staff.some((item) => item.id === saved.id);
        const others = staff.filter((item) => item.id !== saved.id);
        setStaff(
            [...others, saved].sort((left, right) =>
                left.fullName.localeCompare(right.fullName),
            ),
        );
        setEditor(null);

        if (isNew) {
            notify(`${saved.fullName} added`);
            return;
        }
        notify(`${saved.fullName} updated`);
    }

    const isBusy = shellLoading || loading;
    const showSkeleton = isBusy && staff.length === 0 && !loadError;

    let staffContent: ReactNode;

    if (showSkeleton) {
        staffContent = <StaffTableSkeleton />;
    } else if (loadError) {
        staffContent = (
            <div role="alert">
                <EmptyState
                    icon="staff"
                    title="Unable to load staff accounts"
                    description={loadError}
                    action={
                        <button
                            type="button"
                            className="button secondary"
                            onClick={retryLoad}
                        >
                            Try again
                        </button>
                    }
                />
            </div>
        );
    } else if (staff.length === 0) {
        staffContent = (
            <EmptyState
                icon="staff"
                title="No staff accounts yet"
                description="Staff accounts created by an admin will appear here."
            />
        );
    } else {
        staffContent = (
            <div className="table-wrap">
                <table className="staff-table">
                    <thead>
                        <tr>
                            <th>Name</th>
                            <th>Email</th>
                            <th>Role</th>
                            <th>Status</th>
                            <th>Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {staff.map((member) => {
                            const isSelf = member.id === signedInId;
                            let selfTag = null;
                            if (isSelf) {
                                selfTag = <small className="you">You</small>;
                            }

                            return (
                                <tr key={member.id}>
                                    <td>
                                        <strong>{member.fullName}</strong>
                                        {selfTag}
                                    </td>
                                    <td>{member.email}</td>
                                    <td>{roleLabel(member.role)}</td>
                                    <td>
                                        <span
                                            className={activeBadgeClass(
                                                member.isActive,
                                            )}
                                        >
                                            {activeLabel(member.isActive)}
                                        </span>
                                    </td>
                                    <td>
                                        <div className="staff-actions">
                                        <button
                                            type="button"
                                            className="table-button"
                                            disabled={pendingStaffId !== null}
                                            onClick={() =>
                                                setEditor({ member })
                                            }
                                        >
                                            Edit
                                        </button>
                                        <button
                                            type="button"
                                            className="table-button"
                                            disabled={
                                                isSelf ||
                                                pendingStaffId !== null
                                            }
                                            onClick={() => handleToggle(member)}
                                        >
                                            {toggleLabel(member.isActive)}
                                        </button>
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        );
    }

    let editorDialog = null;
    if (editor) {
        editorDialog = (
            <StaffEditorDialog
                member={editor.member}
                isSelf={editor.member?.id === signedInId}
                onClose={() => setEditor(null)}
                onSaved={handleSaved}
            />
        );
    }

    return (
        <div className="admin-stack">
            <div className="admin-note">
                <strong>Staff accounts</strong>
                <p>
                    Deactivating an account hides it from the front desk without
                    deleting its audit history.
                </p>
            </div>

            <section
                className="page-card card staff-card"
                aria-busy={isBusy}
            >
                <header className="page-card-head">
                    <div>
                        <h2>Staff accounts</h2>
                        <p>Studio staff and administrator access.</p>
                    </div>
                    <button
                        type="button"
                        className="button primary"
                        onClick={() => setEditor({ member: null })}
                    >
                        <Icon name="plus" />
                        Add staff account
                    </button>
                </header>
                <div className="staff-table-body">{staffContent}</div>
                <div className="panel-hint">
                    <Icon name="staff" /> Signed in as {signedIn}
                </div>
            </section>
            {editorDialog}
        </div>
    );
}
