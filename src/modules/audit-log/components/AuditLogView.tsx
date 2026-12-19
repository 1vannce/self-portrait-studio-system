"use client";

import { useEffect, useState, type ReactNode } from "react";

import { useFrontDesk } from "@/components/shell/useFrontDesk";
import EmptyState from "@/components/ui/EmptyState";
import Skeleton from "@/components/ui/Skeleton";
import { formatDateTime } from "@/lib/format";
import type { ResponseAuditLogDTO } from "@/schemas";
import { getAuditLogsAction } from "../audit-log.actions";

const PAGE_SIZE = 10;
const skeletonRowKeys = Array.from(
    { length: PAGE_SIZE },
    (_, index) => `audit-skeleton-${index}`,
);

type AuditAction = ResponseAuditLogDTO["action"];

const actionLabels: Record<AuditAction, string> = {
    create: "Create",
    update: "Update",
    deactivate: "Deactivate",
    login: "Login",
    logout: "Logout",
    login_failed: "Failed login",
};

function formatValue(value: unknown): string {
    if (value === null) {
        return "null";
    }

    if (value === undefined) {
        return "—";
    }

    if (typeof value === "string") {
        return value;
    }

    if (typeof value === "number" || typeof value === "boolean") {
        return String(value);
    }

    try {
        const serialized = JSON.stringify(value);
        if (serialized === undefined) {
            return String(value);
        }

        return serialized;
    } catch {
        return String(value);
    }
}

function changeLines(entry: ResponseAuditLogDTO): string[] {
    if (!entry.oldValues && !entry.newValues) {
        return [];
    }

    const oldValues = entry.oldValues ?? {};
    const newValues = entry.newValues ?? {};
    const keys = Array.from(
        new Set([...Object.keys(oldValues), ...Object.keys(newValues)]),
    );
    const lines: string[] = [];

    for (const key of keys) {
        const hasOld = Object.prototype.hasOwnProperty.call(oldValues, key);
        const hasNew = Object.prototype.hasOwnProperty.call(newValues, key);

        if (hasOld && hasNew) {
            const oldText = formatValue(oldValues[key]);
            const newText = formatValue(newValues[key]);

            if (oldText === newText) {
                lines.push(`${key}: ${oldText}`);
            } else {
                lines.push(`${key}: ${oldText} → ${newText}`);
            }

            continue;
        }

        if (hasNew) {
            lines.push(`${key}: ${formatValue(newValues[key])}`);
            continue;
        }

        lines.push(`${key}: ${formatValue(oldValues[key])} → removed`);
    }

    return lines;
}

function ChangeDetails({ entry }: { entry: ResponseAuditLogDTO }) {
    const lines = changeLines(entry);

    if (lines.length === 0) {
        return <span className="change-cell">—</span>;
    }

    return (
        <div className="change-cell">
            {lines.map((line, index) => (
                <div key={`${entry.id}-${index}`}>{line}</div>
            ))}
        </div>
    );
}

function AuditLogSkeleton() {
    return (
        <div
            className="table-wrap audit-log-skeleton"
            aria-hidden="true"
        >
            <table>
                <thead>
                    <tr>
                        <th>When</th>
                        <th>Actor</th>
                        <th>Action</th>
                        <th>Target</th>
                        <th>Change</th>
                    </tr>
                </thead>
                <tbody>
                    {skeletonRowKeys.map((rowKey) => (
                        <tr key={rowKey}>
                            <td>
                                <Skeleton style={{ width: "78%", height: 12 }} />
                            </td>
                            <td>
                                <Skeleton style={{ width: "86%", height: 12 }} />
                                <Skeleton
                                    style={{
                                        width: "52%",
                                        height: 9,
                                        marginTop: 7,
                                    }}
                                />
                            </td>
                            <td>
                                <Skeleton
                                    style={{
                                        width: 72,
                                        height: 22,
                                        borderRadius: 999,
                                    }}
                                />
                            </td>
                            <td>
                                <Skeleton style={{ width: "62%", height: 12 }} />
                                <Skeleton
                                    style={{
                                        width: "84%",
                                        height: 9,
                                        marginTop: 7,
                                    }}
                                />
                            </td>
                            <td>
                                <Skeleton style={{ width: "90%", height: 12 }} />
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

export default function AuditLogView() {
    const state = useFrontDesk();
    const [entries, setEntries] = useState<ResponseAuditLogDTO[]>([]);
    const [offset, setOffset] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [reloadToken, setReloadToken] = useState(0);

    useEffect(() => {
        if (state.role !== "Admin" || state.isLoading) {
            return;
        }

        let active = true;

        async function loadEntries() {
            setLoading(true);
            setError(null);

            try {
                const result = await getAuditLogsAction({
                    limit: PAGE_SIZE,
                    offset,
                });
                if (!active) {
                    return;
                }

                if (!result.success) {
                    setEntries([]);
                    setError(result.error);
                    return;
                }

                setEntries(result.data);
            } catch {
                if (active) {
                    setEntries([]);
                    setError("Unable to load audit logs. Please try again.");
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        }

        void loadEntries();

        return () => {
            active = false;
        };
    }, [offset, reloadToken, state.isLoading, state.role]);

    if (state.role !== "Admin") {
        return null;
    }

    function retry() {
        setLoading(true);
        setReloadToken((value) => value + 1);
    }

    const showSkeleton =
        state.isLoading || (loading && entries.length === 0 && !error);
    let activityContent: ReactNode;

    if (showSkeleton) {
        activityContent = <AuditLogSkeleton />;
    } else if (error) {
        activityContent = (
            <div role="alert">
                <EmptyState
                    icon="log"
                    title="Unable to load audit log"
                    description={error}
                    action={
                        <button
                            type="button"
                            className="button secondary"
                            onClick={retry}
                        >
                            Try again
                        </button>
                    }
                />
            </div>
        );
    } else if (offset > 0 && entries.length === 0) {
        activityContent = (
            <EmptyState
                icon="log"
                title="No more audit entries"
                description="There are no older audit entries to show."
            />
        );
    } else if (entries.length > 0) {
        activityContent = (
            <div className="table-wrap">
                <table>
                    <thead>
                        <tr>
                            <th>When</th>
                            <th>Actor</th>
                            <th>Action</th>
                            <th>Target</th>
                            <th>Change</th>
                        </tr>
                    </thead>
                    <tbody>
                        {entries.map((entry) => (
                            <tr key={entry.id}>
                                <td>{formatDateTime(entry.createdAt)}</td>
                                <td>
                                    <span
                                        className={
                                            entry.staffId ? "code" : undefined
                                        }
                                    >
                                        {entry.staffId ?? "System"}
                                    </span>
                                    {entry.ipAddress ? (
                                        <small>IP {entry.ipAddress}</small>
                                    ) : null}
                                </td>
                                <td>
                                    <span
                                        className={`activity-tag action-${entry.action}`}
                                    >
                                        {actionLabels[entry.action]}
                                    </span>
                                </td>
                                <td>
                                    <span className="code">
                                        {entry.tableName}
                                    </span>
                                    {entry.recordId ? (
                                        <small>{entry.recordId}</small>
                                    ) : null}
                                </td>
                                <td className="wide-cell">
                                    <ChangeDetails entry={entry} />
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        );
    } else {
        activityContent = (
            <EmptyState
                icon="log"
                title="No audit entries yet"
                description="Staff actions, logins, and record changes will appear here."
            />
        );
    }

    const pageNumber = Math.floor(offset / PAGE_SIZE) + 1;
    const isLoading = state.isLoading || loading;

    return (
        <div className="admin-stack audit-log-view">
            <section
                className="page-card card audit-log-card"
                aria-busy={isLoading}
            >
                <header className="page-card-head">
                    <div>
                        <h2>Audit log</h2>
                        <p>Recent staff actions and record changes.</p>
                    </div>
                </header>
                <div className="audit-log-body">{activityContent}</div>
                <footer className="audit-log-footer">
                    <button
                        type="button"
                        className="button secondary"
                        disabled={offset === 0 || isLoading}
                        onClick={() => {
                            setLoading(true);
                            setOffset(Math.max(0, offset - PAGE_SIZE));
                        }}
                    >
                        Previous
                    </button>
                    <span aria-live="polite">Page {pageNumber}</span>
                    <button
                        type="button"
                        className="button secondary"
                        disabled={
                            entries.length < PAGE_SIZE || isLoading
                        }
                        onClick={() => {
                            setLoading(true);
                            setOffset(offset + PAGE_SIZE);
                        }}
                    >
                        Next
                    </button>
                </footer>
            </section>
        </div>
    );
}
