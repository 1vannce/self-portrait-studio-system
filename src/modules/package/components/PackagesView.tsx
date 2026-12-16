"use client";

import { useFrontDesk } from "@/components/shell/useFrontDesk";
import PageSkeleton from "@/components/ui/PageSkeleton";
import AddonsPanel from "@/modules/addon/components/AddonsPanel";

import PackagesPanel from "./PackagesPanel";

export default function PackagesView() {
    const state = useFrontDesk();

    if (state.role !== "Admin") {
        return null;
    }

    if (state.isLoading) {
        return <PageSkeleton page="Packages and add-ons" />;
    }

    return (
        <div className="admin-stack">
            <div className="admin-note">
                <strong>Catalog controls</strong>
                <p>
                    Packages and add-ons are deactivated rather than removed so
                    past reservations keep their price snapshot.
                </p>
            </div>

            <div className="admin-catalog-grid">
                <PackagesPanel
                    packages={state.packages}
                    onTogglePackage={state.togglePackage}
                    notify={state.notify}
                />
                <AddonsPanel
                    addons={state.addons}
                    onToggleAddon={state.toggleAddon}
                    notify={state.notify}
                />
            </div>
        </div>
    );
}
