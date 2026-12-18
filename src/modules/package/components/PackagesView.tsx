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
            <div className="admin-catalog-grid">
                <PackagesPanel notify={state.notify} />
                <AddonsPanel notify={state.notify} />
            </div>
        </div>
    );
}
