import type { ReactNode } from "react";

import type { FrontDeskReservation } from "@/components/types/front-desk.types";
import EmptyState from "@/components/ui/EmptyState";
import Icon from "@/components/ui/Icons";
import PaymentBadge from "@/components/ui/PaymentBadge";
import StatusBadge from "@/components/ui/StatusBadge";
import { formatTime, isDimmedStatus, statusLabel } from "@/lib/format";

type TodayPageProps = {
    reservations: FrontDeskReservation[];
    selected: FrontDeskReservation | null;
    onSelect: (reservation: FrontDeskReservation) => void;
    sidePanel: ReactNode;
};

function rowClass(
    reservation: FrontDeskReservation,
    selected: FrontDeskReservation | null,
): string {
    if (selected && selected.code === reservation.code) {
        return "schedule-row selected";
    }

    if (isDimmedStatus(reservation.status)) {
        return "schedule-row dimmed";
    }

    return "schedule-row";
}

function guestMeta(reservation: FrontDeskReservation): string {
    let meta = `${reservation.pax} pax`;
    if (reservation.pets > 0) {
        meta += ` · ${reservation.pets} pet`;
    }
    if (reservation.occasion) {
        meta += ` · ${reservation.occasion}`;
    }
    return meta;
}

export default function TodayPage({
    reservations,
    selected,
    onSelect,
    sidePanel,
}: TodayPageProps) {
    let scheduleContent = (
        <EmptyState
            icon="today"
            title="No reservations today"
            description="Incoming reservations and walk-in guests will appear here as they are added."
        />
    );

    if (reservations.length > 0) {
        scheduleContent = (
            <div>
                {reservations.map((reservation) => (
                    <button
                        key={reservation.code}
                        type="button"
                        className={rowClass(reservation, selected)}
                        onClick={() => onSelect(reservation)}
                    >
                        <div className="time-block">
                            <strong>{formatTime(reservation.scheduledAt)}</strong>
                            <span>{reservation.packageName}</span>
                        </div>
                        <div className="guest-block">
                            <strong>{reservation.customerName}</strong>
                            <span>{guestMeta(reservation)}</span>
                        </div>
                        <div className="row-status">
                            <StatusBadge status={statusLabel(reservation.status)} />
                            <PaymentBadge reservation={reservation} />
                        </div>
                        <Icon name="chevron" />
                    </button>
                ))}
            </div>
        );
    }

    return (
        <div className="today-grid">
            <section className="card">
                <header className="schedule-header">
                    <h2>Today&apos;s schedule</h2>
                    <div className="schedule-filters">
                        <button type="button" className="selected">
                            <Icon name="today" />
                            Today
                            <span>{reservations.length}</span>
                        </button>
                    </div>
                </header>
                {scheduleContent}
            </section>
            {sidePanel}
        </div>
    );
}
