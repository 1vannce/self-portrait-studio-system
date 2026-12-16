"use client";

import { useFrontDesk } from "@/components/shell/useFrontDesk";
import type {
    FrontDeskReservation,
    ReservationFilter,
} from "@/components/types/front-desk.types";
import EmptyState from "@/components/ui/EmptyState";
import PageSkeleton from "@/components/ui/PageSkeleton";
import PaymentBadge from "@/components/ui/PaymentBadge";
import StatusBadge from "@/components/ui/StatusBadge";
import { formatDateTime, statusLabel } from "@/lib/format";

const filterOptions: Array<{ value: ReservationFilter; label: string }> = [
    { value: "All", label: "All" },
    { value: "confirmed", label: "Confirmed" },
    { value: "checked_in", label: "Checked in" },
    { value: "in_session", label: "In session" },
    { value: "completed", label: "Completed" },
    { value: "cancelled", label: "Cancelled" },
    { value: "no_show", label: "No-show" },
];

function countFor(
    reservations: FrontDeskReservation[],
    value: ReservationFilter,
): number {
    if (value === "All") {
        return reservations.length;
    }

    return reservations.filter((item) => item.status === value).length;
}

export default function ReservationsView() {
    const state = useFrontDesk();

    if (state.isLoading) {
        return <PageSkeleton page="Reservations" />;
    }

    const reservations = state.reservations;
    const filter = state.reservationFilter;
    const onFilter = state.setReservationFilter;
    const onFlow = state.flowToReservation;

    let visibleReservations = reservations;
    if (filter !== "All") {
        visibleReservations = reservations.filter(
            (item) => item.status === filter,
        );
    }

    let content = null;

    if (visibleReservations.length > 0) {
        content = (
            <div className="table-wrap">
                <table>
                    <thead>
                        <tr>
                            <th>Code</th>
                            <th>Customer</th>
                            <th>Schedule</th>
                            <th>Pax</th>
                            <th>Status</th>
                            <th>Payment</th>
                            <th>Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {visibleReservations.map((reservation) => (
                            <tr key={reservation.code}>
                                <td>
                                    <span className="code">
                                        {reservation.code}
                                    </span>
                                </td>
                                <td>
                                    <strong>{reservation.customerName}</strong>
                                    <small>{reservation.packageName}</small>
                                </td>
                                <td>{formatDateTime(reservation.scheduledAt)}</td>
                                <td>
                                    {reservation.pax} pax · {reservation.pets}{" "}
                                    pet
                                </td>
                                <td>
                                    <StatusBadge
                                        status={statusLabel(
                                            reservation.status,
                                        )}
                                    />
                                </td>
                                <td>
                                    <PaymentBadge reservation={reservation} />
                                </td>
                                <td>
                                    <button
                                        type="button"
                                        className="table-button"
                                        onClick={() =>
                                            onFlow(reservation, "details")
                                        }
                                    >
                                        Open
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        );
    } else if (reservations.length === 0) {
        content = (
            <EmptyState
                icon="reservations"
                title="No reservations yet"
                description="New reservations and walk-in guests will appear here after they are booked."
            />
        );
    } else {
        content = (
            <EmptyState
                icon="reservations"
                title="No reservations match this filter"
                description="Try another status filter to see more reservations."
                action={
                    <button
                        type="button"
                        className="button secondary"
                        onClick={() => onFilter("All")}
                    >
                        Show all reservations
                    </button>
                }
            />
        );
    }

    return (
        <section className="page-card card">
            <header className="page-card-head">
                <div>
                    <h2>Reservations</h2>
                    <p>
                        Review booking status, schedule, and remaining balance.
                    </p>
                </div>
            </header>
            <div className="filter-row" aria-label="Filter reservations">
                {filterOptions.map((option) => {
                    let buttonClass = "";
                    if (filter === option.value) {
                        buttonClass = "selected";
                    }

                    return (
                        <button
                            key={option.value}
                            type="button"
                            className={buttonClass}
                            onClick={() => onFilter(option.value)}
                        >
                            {option.label}
                            <span>{countFor(reservations, option.value)}</span>
                        </button>
                    );
                })}
            </div>
            {content}
        </section>
    );
}
