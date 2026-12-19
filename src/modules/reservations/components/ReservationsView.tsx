"use client";

import { useEffect, useState, type ReactNode } from "react";

import { useFrontDesk } from "@/components/shell/useFrontDesk";
import type { ReservationFilter } from "@/components/types/front-desk.types";
import EmptyState from "@/components/ui/EmptyState";
import PaymentBadge from "@/components/ui/PaymentBadge";
import Skeleton from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import { formatDateTime, statusLabel } from "@/lib/format";
import {
    getReservationByIdAction,
    getReservationsAction,
} from "@/modules/reservations/reservation.actions";
import type { ReservationReadDTO } from "@/schemas";

import ReservationDetailPanel from "./ReservationDetailPanel";

const PAGE_SIZE = 12;

const filterOptions: Array<{ value: ReservationFilter; label: string }> = [
    { value: "All", label: "All" },
    { value: "confirmed", label: "Confirmed" },
    { value: "checked_in", label: "Checked in" },
    { value: "in_session", label: "In session" },
    { value: "completed", label: "Completed" },
    { value: "cancelled", label: "Cancelled" },
    { value: "no_show", label: "No-show" },
];

const skeletonRowKeys = Array.from(
    { length: PAGE_SIZE },
    (_, index) => `reservations-skeleton-${index}`,
);

function countFor(
    reservations: ReservationReadDTO[],
    value: ReservationFilter,
): number {
    if (value === "All") {
        return reservations.length;
    }

    return reservations.filter((item) => item.status === value).length;
}

function ReservationsTableSkeleton() {
    return (
        <div className="table-wrap reservations-skeleton" aria-hidden="true">
            <table className="reservations-table">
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
                    {skeletonRowKeys.map((rowKey) => (
                        <tr key={rowKey}>
                            <td>
                                <Skeleton
                                    style={{ width: "72%", height: 12 }}
                                />
                            </td>
                            <td>
                                <Skeleton
                                    style={{ width: "74%", height: 12 }}
                                />
                                <Skeleton
                                    style={{
                                        width: "46%",
                                        height: 9,
                                        marginTop: 7,
                                    }}
                                />
                            </td>
                            <td>
                                <Skeleton
                                    style={{ width: "84%", height: 12 }}
                                />
                            </td>
                            <td>
                                <Skeleton
                                    style={{ width: "68%", height: 12 }}
                                />
                            </td>
                            <td>
                                <Skeleton
                                    style={{
                                        width: 72,
                                        height: 22,
                                        borderRadius: 999,
                                    }}
                                />
                            </td>
                            <td>
                                <Skeleton
                                    style={{
                                        width: 88,
                                        height: 22,
                                        borderRadius: 999,
                                    }}
                                />
                            </td>
                            <td>
                                <Skeleton
                                    style={{
                                        width: 56,
                                        height: 30,
                                        borderRadius: 8,
                                    }}
                                />
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

export default function ReservationsView() {
    const state = useFrontDesk();
    const shellLoading = state.isLoading;

    const [reservations, setReservations] = useState<ReservationReadDTO[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [reloadToken, setReloadToken] = useState(0);
    const [filter, setFilter] = useState<ReservationFilter>("All");
    const [page, setPage] = useState(1);

    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [detail, setDetail] = useState<ReservationReadDTO | null>(null);
    const [detailLoading, setDetailLoading] = useState(false);
    const [detailError, setDetailError] = useState<string | null>(null);
    const [detailReloadToken, setDetailReloadToken] = useState(0);

    useEffect(() => {
        if (shellLoading) {
            return;
        }

        let active = true;

        async function loadReservations() {
            setLoading(true);
            setLoadError(null);

            try {
                const result = await getReservationsAction();
                if (!active) {
                    return;
                }

                if (result.success) {
                    setReservations(result.data);
                    setPage(1);
                    return;
                }

                setReservations([]);
                setPage(1);
                setLoadError(result.error);
            } catch {
                if (active) {
                    setReservations([]);
                    setLoadError(
                        "Unable to load reservations. Please try again.",
                    );
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        }

        void loadReservations();

        return () => {
            active = false;
        };
    }, [reloadToken, shellLoading]);

    useEffect(() => {
        if (!selectedId) {
            return;
        }

        const reservationId = selectedId;
        let active = true;

        async function loadDetail() {
            setDetailLoading(true);
            setDetailError(null);

            try {
                const result = await getReservationByIdAction(reservationId);
                if (!active) {
                    return;
                }

                if (result.success) {
                    setDetail(result.data);
                    return;
                }

                setDetail(null);
                setDetailError(result.error);
            } catch {
                if (active) {
                    setDetail(null);
                    setDetailError(
                        "Unable to load the reservation. Please try again.",
                    );
                }
            } finally {
                if (active) {
                    setDetailLoading(false);
                }
            }
        }

        void loadDetail();

        return () => {
            active = false;
        };
    }, [detailReloadToken, selectedId]);

    const isBusy = shellLoading || loading;
    const showSkeleton = isBusy && reservations.length === 0 && !loadError;

    function retryLoad() {
        setLoadError(null);
        setLoading(true);
        setReloadToken((value) => value + 1);
    }

    function retryDetail() {
        setDetailError(null);
        setDetailLoading(true);
        setDetailReloadToken((value) => value + 1);
    }

    function handleOpen(reservation: ReservationReadDTO) {
        if (selectedId === reservation.id) {
            return;
        }

        setSelectedId(reservation.id);
        setDetail(null);
        setDetailError(null);
        setDetailLoading(true);
    }

    function handleFilter(nextFilter: ReservationFilter) {
        setFilter(nextFilter);
        setPage(1);
    }

    let visibleReservations = reservations;
    if (filter !== "All") {
        visibleReservations = reservations.filter(
            (item) => item.status === filter,
        );
    }

    const totalPages = Math.max(
        1,
        Math.ceil(visibleReservations.length / PAGE_SIZE),
    );
    let currentPage = page;
    if (currentPage > totalPages) {
        currentPage = totalPages;
    }

    const pageStart = (currentPage - 1) * PAGE_SIZE;
    const pagedReservations = visibleReservations.slice(
        pageStart,
        pageStart + PAGE_SIZE,
    );
    const pageEnd = pageStart + pagedReservations.length;
    let rangeStart = 0;
    if (pagedReservations.length > 0) {
        rangeStart = pageStart + 1;
    }

    let content: ReactNode;

    if (showSkeleton) {
        content = <ReservationsTableSkeleton />;
    } else if (loadError) {
        content = (
            <div role="alert">
                <EmptyState
                    icon="reservations"
                    title="Unable to load reservations"
                    description={loadError}
                    action={
                        <button
                            type="button"
                            className="button secondary"
                            onClick={retryLoad}
                        >
                            Try again
                        </button>
                    }
                />
            </div>
        );
    } else if (visibleReservations.length > 0) {
        content = (
            <div className="table-wrap">
                <table className="reservations-table">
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
                        {pagedReservations.map((reservation) => (
                            <tr key={reservation.id}>
                                <td>
                                    <span className="code">
                                        {reservation.code}
                                    </span>
                                </td>
                                <td>
                                    <strong>{reservation.customerName}</strong>
                                    <small>{reservation.packageName}</small>
                                </td>
                                <td>
                                    {formatDateTime(reservation.scheduledAt)}
                                </td>
                                <td>
                                    {reservation.pax} pax · {reservation.pets}{" "}
                                    pet
                                </td>
                                <td>
                                    <StatusBadge
                                        status={statusLabel(reservation.status)}
                                    />
                                </td>
                                <td>
                                    <PaymentBadge reservation={reservation} />
                                </td>
                                <td>
                                    <button
                                        type="button"
                                        className="table-button"
                                        onClick={() => handleOpen(reservation)}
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
                        onClick={() => handleFilter("All")}
                    >
                        Show all reservations
                    </button>
                }
            />
        );
    }

    return (
        <div className="reservations-grid">
            <section className="page-card card" aria-busy={isBusy}>
                <header className="page-card-head">
                    <div>
                        <h2>Reservations</h2>
                        <p>
                            Review booking status, schedule, and remaining
                            balance.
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
                                onClick={() => handleFilter(option.value)}
                            >
                                {option.label}
                                <span>
                                    {countFor(reservations, option.value)}
                                </span>
                            </button>
                        );
                    })}
                </div>
                <div className="reservations-list-body">{content}</div>
                <footer className="reservations-pagination">
                    <span>
                        Showing {rangeStart}–{pageEnd} of{" "}
                        {visibleReservations.length}
                    </span>
                    <div className="reservations-pagination-controls">
                        <button
                            type="button"
                            className="button secondary"
                            disabled={isBusy || currentPage <= 1}
                            onClick={() => setPage(currentPage - 1)}
                        >
                            Previous
                        </button>
                        <span aria-live="polite">
                            Page {currentPage} of {totalPages}
                        </span>
                        <button
                            type="button"
                            className="button secondary"
                            disabled={isBusy || currentPage >= totalPages}
                            onClick={() => setPage(currentPage + 1)}
                        >
                            Next
                        </button>
                    </div>
                </footer>
            </section>
            <ReservationDetailPanel
                reservation={detail}
                loading={detailLoading}
                error={detailError}
                onRetry={retryDetail}
            />
        </div>
    );
}
