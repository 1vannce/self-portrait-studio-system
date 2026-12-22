"use client";

import { useState } from "react";

import { useFrontDesk } from "@/components/shell/useFrontDesk";
import EmptyState from "@/components/ui/EmptyState";
import PageSkeleton from "@/components/ui/PageSkeleton";
import PaymentBadge from "@/components/ui/PaymentBadge";
import StatusBadge from "@/components/ui/StatusBadge";
import { formatTime, isDimmedStatus, statusLabel } from "@/lib/format";
import type { ReservationReadDTO } from "@/schemas";

import { getTodayReservationsAction } from "../reservation.actions";
import ReservationPanel from "./ReservationPanel";
import { useReservations } from "./useReservations";

const REFRESH_MS = 60_000;

/** The reservation staff most likely need: running, then waiting, then next. */
function mostUrgent(items: ReservationReadDTO[]): ReservationReadDTO | null {
    for (const status of ["in_session", "checked_in", "confirmed"] as const) {
        const match = items.find((item) => item.status === status);
        if (match) {
            return match;
        }
    }
    return items[0] ?? null;
}

function groupText(reservation: ReservationReadDTO): string {
    let people = `${reservation.pax} people`;
    if (reservation.pax === 1) {
        people = "1 person";
    }
    if (reservation.pets === 0) {
        return people;
    }
    if (reservation.pets === 1) {
        return `${people} and 1 pet`;
    }
    return `${people} and ${reservation.pets} pets`;
}

export default function TodayView() {
    const { version, selectedId, select } = useFrontDesk();
    const { reservations, loading, error, retry, replace } = useReservations(
        getTodayReservationsAction,
        { version, refreshMs: REFRESH_MS },
    );

    // The reservation on screen stays until staff pick another one, even when
    // its status changes or a refresh makes a different one more urgent.
    const [shownId, setShownId] = useState<string | null>(null);

    if (loading) {
        return <PageSkeleton page="Today" />;
    }

    const selected =
        reservations.find((item) => item.id === selectedId) ??
        reservations.find((item) => item.id === shownId) ??
        mostUrgent(reservations);
    if (selected && selected.id !== shownId) {
        setShownId(selected.id);
    }

    let schedule = (
        <EmptyState
            icon="today"
            title="No reservations today"
            description="Add a walk-in, or wait for a customer to book from Messenger. This list updates every minute."
        />
    );
    if (error) {
        schedule = (
            <div role="alert">
                <EmptyState
                    icon="today"
                    title="Unable to load today's schedule"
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
    } else if (reservations.length > 0) {
        schedule = (
            <ul className="schedule-list">
                {reservations.map((reservation) => {
                    const isSelected = reservation.id === selected?.id;
                    let className = "schedule-row";
                    if (isDimmedStatus(reservation.status)) {
                        className += " dimmed";
                    }
                    if (isSelected) {
                        className += " selected";
                    }
                    return (
                        <li key={reservation.id}>
                            <button
                                type="button"
                                className={className}
                                aria-pressed={isSelected}
                                onClick={() => select(reservation.id)}
                            >
                                <span
                                    className={`backdrop-strip ${reservation.backdrop}`}
                                    title={`${reservation.backdrop} backdrop`}
                                />
                                <strong className="time-block">
                                    {formatTime(reservation.scheduledAt)}
                                </strong>
                                <span className="guest-block">
                                    <strong>{reservation.customerName}</strong>
                                    <span>
                                        {reservation.packageName},{" "}
                                        {groupText(reservation)}
                                    </span>
                                </span>
                                <span className="row-status">
                                    <StatusBadge
                                        status={statusLabel(reservation.status)}
                                    />
                                    <PaymentBadge reservation={reservation} />
                                </span>
                            </button>
                        </li>
                    );
                })}
            </ul>
        );
    }

    return (
        <div className="today-grid">
            <section className="card" aria-label="Today's schedule">
                {schedule}
            </section>
            <ReservationPanel
                reservation={selected}
                emptyText="Choose a reservation from today's schedule."
                onChanged={replace}
            />
        </div>
    );
}
