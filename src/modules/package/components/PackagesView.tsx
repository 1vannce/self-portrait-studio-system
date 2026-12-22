"use client";

import { useFrontDesk } from "@/components/shell/useFrontDesk";
import AddonsPanel from "@/modules/addon/components/AddonsPanel";

import PackagesPanel from "./PackagesPanel";

export default function PackagesView() {
    const state = useFrontDesk();

    if (state.role !== "Admin") {
        return null;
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
