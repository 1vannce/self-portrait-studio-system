"use client";

import type { ReactNode } from "react";

import type { SignedInStaff } from "@/components/types/front-desk.types";
import NewReservationDialog from "@/modules/reservations/components/NewReservationDialog";

import Sidebar from "./Sidebar";
import Toast from "./Toast";
import TopHeader from "./TopHeader";
import { FrontDeskProvider, useFrontDesk } from "./useFrontDesk";

function WorkspaceFrame({ children }: { children: ReactNode }) {
    const state = useFrontDesk();

    let toast = null;
    if (state.toast) {
        toast = (
            <Toast
                message={state.toast}
                onDismiss={state.dismissToast}
            />
        );
    }

    let bookingDialog = null;
    if (state.bookingMode) {
        bookingDialog = (
            <NewReservationDialog
                mode={state.bookingMode}
                onClose={state.closeBooking}
                onCreated={state.finishBooking}
            />
        );
    }

    return (
        <div className="app-shell">
            <Sidebar
                activePage={state.page}
                role={state.role}
                signedIn={state.signedIn}
                onSignOut={state.signOut}
            />
            <main className="main-area">
                <TopHeader
                    page={state.page}
                    role={state.role}
                    onOpenBooking={state.openBooking}
                />
                <div className="page-content">{children}</div>
            </main>
            {bookingDialog}
            {toast}
        </div>
    );
}

type FrontDeskShellProps = {
    staff: SignedInStaff;
    children: ReactNode;
};

export default function FrontDeskShell({
    staff,
    children,
}: FrontDeskShellProps) {
    return (
        <FrontDeskProvider staff={staff}>
            <WorkspaceFrame>{children}</WorkspaceFrame>
        </FrontDeskProvider>
    );
}
