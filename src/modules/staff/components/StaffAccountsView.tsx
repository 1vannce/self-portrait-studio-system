"use client";

import { useFrontDesk } from "@/components/shell/useFrontDesk";
import type { StaffRecord } from "@/components/types/front-desk.types";
import EmptyState from "@/components/ui/EmptyState";
import Icon from "@/components/ui/Icons";
import PageSkeleton from "@/components/ui/PageSkeleton";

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

export default function StaffAccountsView() {
    const state = useFrontDesk();

    if (state.role !== "Admin") {
        return null;
    }

    if (state.isLoading) {
        return <PageSkeleton page="Staff accounts" />;
    }

    const staff = state.staff;
    const signedIn = state.signedIn;
    const onToggle = state.toggleStaff;

    let staffContent = (
        <EmptyState
            icon="staff"
            title="No staff accounts yet"
            description="Staff accounts created by an admin will appear here."
        />
    );

    if (staff.length > 0) {
        staffContent = (
            <div className="table-wrap">
                <table>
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
                            const isSelf = member.fullName === signedIn;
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
                                        <button
                                            type="button"
                                            className="table-button"
                                            disabled={isSelf}
                                            onClick={() => onToggle(member.id)}
                                        >
                                            {toggleLabel(member.isActive)}
                                        </button>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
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

            <section className="page-card card">
                <header className="page-card-head">
                    <div>
                        <h2>Staff accounts</h2>
                        <p>Studio staff and administrator access.</p>
                    </div>
                </header>
                {staffContent}
                <div className="panel-hint">
                    <Icon name="staff" /> Signed in as {signedIn}
                </div>
            </section>
        </div>
    );
}
