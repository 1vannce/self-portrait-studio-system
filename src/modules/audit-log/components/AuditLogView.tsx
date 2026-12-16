"use client";

import { useFrontDesk } from "@/components/shell/useFrontDesk";
import type { ActivityEntry } from "@/components/types/front-desk.types";
import EmptyState from "@/components/ui/EmptyState";
import PageSkeleton from "@/components/ui/PageSkeleton";
import { formatDateTime } from "@/lib/format";

function actionLabel(action: ActivityEntry["action"]): string {
    if (action === "create") {
        return "Create";
    }

    if (action === "update") {
        return "Update";
    }

    if (action === "deactivate") {
        return "Deactivate";
    }

    return "Login";
}

export default function AuditLogView() {
    const state = useFrontDesk();

    if (state.role !== "Admin") {
        return null;
    }

    if (state.isLoading) {
        return <PageSkeleton page="Audit log" />;
    }

    const activities = state.activities;

    let activityContent = (
        <EmptyState
            icon="log"
            title="No audit entries yet"
            description="Staff actions, logins, and record changes will appear here."
        />
    );

    if (activities.length > 0) {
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
                        {activities.map((entry) => (
                            <tr key={entry.id}>
                                <td>{formatDateTime(entry.createdAt)}</td>
                                <td>{entry.actor}</td>
                                <td>
                                    <span
                                        className={`activity-tag action-${entry.action}`}
                                    >
                                        {actionLabel(entry.action)}
                                    </span>
                                </td>
                                <td>
                                    <span className="code">{entry.target}</span>
                                </td>
                                <td className="wide-cell">
                                    <span className="change-cell">
                                        {entry.change}
                                    </span>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        );
    }

    return (
        <div className="admin-stack">
            <section className="page-card card">
                <header className="page-card-head">
                    <div>
                        <h2>Audit log</h2>
                        <p>Recent staff actions and record changes.</p>
                    </div>
                </header>
                {activityContent}
            </section>
        </div>
    );
}
