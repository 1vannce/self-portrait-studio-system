"use client";

import EmptyState from "@/components/ui/EmptyState";
import PageSkeleton from "@/components/ui/PageSkeleton";
import { useFrontDesk } from "@/components/shell/useFrontDesk";

import SidePanel from "./SidePanel";
import TodaySchedule from "./TodaySchedule";

export default function TodayView() {
    const state = useFrontDesk();

    if (state.isLoading) {
        return <PageSkeleton page="Today" />;
    }

    let sidePanel = (
        <aside className="side-panel card">
            <div className="panel-inner">
                <EmptyState
                    compact
                    icon="reservations"
                    title="No reservation selected"
                    description="Choose a reservation from Today's schedule to view guest, package, and payment details."
                />
            </div>
        </aside>
    );

    if (state.selected) {
        sidePanel = (
            <SidePanel
                key={`${state.selected.code}-${state.panel}-${state.bookingMode}`}
                reservation={state.selected}
                panel={state.panel}
                bookingMode={state.bookingMode}
                activePackages={state.activePackages}
                staffName={state.signedIn}
                onPanel={state.setPanel}
                onChange={state.changeReservation}
                onBook={state.bookReservation}
                onPayment={state.recordPayment}
                onCloseDraft={state.closeDraft}
                notify={state.notify}
            />
        );
    }

    return (
        <TodaySchedule
            reservations={state.today}
            selected={state.selected}
            onSelect={state.openReservation}
            sidePanel={sidePanel}
        />
    );
}
