import type { Page } from "@/components/types/page.types";

import Skeleton from "./Skeleton";

type PageSkeletonProps = {
    page: Page;
};

const tableRowKeys = ["one", "two", "three", "four"];
const detailRowKeys = ["one", "two", "three", "four", "five", "six"];

function ScheduleSkeleton() {
    return (
        <div className="today-grid">
            <section className="card">
                <div className="skeleton-schedule-header">
                    <Skeleton style={{ width: "38%", height: 24 }} />
                    <div className="skeleton-filter-row skeleton-filter-row-plain">
                        <Skeleton className="skeleton-pill" />
                    </div>
                </div>
                <div>
                    {tableRowKeys.map((key) => (
                        <div key={key} className="skeleton-schedule-row">
                            <div className="skeleton-stack">
                                <Skeleton
                                    style={{ width: "72%", height: 16 }}
                                />
                                <Skeleton
                                    style={{ width: "90%", height: 10 }}
                                />
                            </div>
                            <div className="skeleton-stack">
                                <Skeleton
                                    style={{ width: "58%", height: 16 }}
                                />
                                <Skeleton
                                    style={{ width: "78%", height: 10 }}
                                />
                            </div>
                            <div className="skeleton-pill-row">
                                <Skeleton className="skeleton-pill" />
                                <Skeleton className="skeleton-pill" />
                            </div>
                            <Skeleton style={{ width: 16, height: 16 }} />
                        </div>
                    ))}
                </div>
            </section>

            <aside className="side-panel card">
                <div className="skeleton-panel-content">
                    <div className="skeleton-stack">
                        <Skeleton style={{ width: "28%", height: 10 }} />
                        <Skeleton style={{ width: "64%", height: 24 }} />
                        <Skeleton style={{ width: "48%", height: 11 }} />
                    </div>
                    <div className="skeleton-section-gap">
                        <Skeleton style={{ width: 104, height: 28 }} />
                    </div>
                    <div>
                        {detailRowKeys.map((key) => (
                            <div key={key} className="skeleton-detail-row">
                                <Skeleton
                                    style={{ width: "74%", height: 11 }}
                                />
                                <Skeleton
                                    style={{
                                        width: "86%",
                                        height: 11,
                                        marginLeft: "auto",
                                    }}
                                />
                            </div>
                        ))}
                    </div>
                    <div className="skeleton-stack skeleton-section-gap">
                        <Skeleton className="skeleton-button" />
                        <Skeleton className="skeleton-button" />
                    </div>
                </div>
            </aside>
        </div>
    );
}

function TableSkeleton({
    filters,
    columns,
}: {
    filters?: boolean;
    columns: number;
}) {
    const columnKeys = Array.from(
        { length: columns },
        (_, index) => `column-${index}`,
    );

    let filterBar = null;
    if (filters) {
        filterBar = (
            <div className="skeleton-filter-row">
                {tableRowKeys.slice(0, 4).map((key) => (
                    <Skeleton key={key} className="skeleton-pill" />
                ))}
            </div>
        );
    }

    return (
        <section className="page-card card">
            <div className="skeleton-header">
                <Skeleton style={{ width: "24%", height: 20 }} />
                <Skeleton style={{ width: "42%", height: 11 }} />
            </div>
            {filterBar}
            <div>
                {tableRowKeys.map((rowKey) => (
                    <div key={rowKey} className="skeleton-table-row">
                        {columnKeys.map((columnKey) => (
                            <Skeleton
                                key={columnKey}
                                style={{ width: "82%", height: 12 }}
                            />
                        ))}
                    </div>
                ))}
            </div>
        </section>
    );
}

function PaymentsSkeleton() {
    return (
        <div className="payments-page">
            <div className="stats-grid">
                {tableRowKeys.map((key) => (
                    <div key={key} className="skeleton-stat">
                        <Skeleton style={{ width: "52%", height: 11 }} />
                        <Skeleton style={{ width: "64%", height: 24 }} />
                        <Skeleton style={{ width: "76%", height: 9 }} />
                    </div>
                ))}
            </div>
            <div className="payments-detail-grid">
                <TableSkeleton columns={3} />
                <TableSkeleton columns={4} />
            </div>
        </div>
    );
}

function AdminSkeleton({ columns }: { columns: number }) {
    return (
        <div className="admin-stack">
            <div className="admin-note">
                <div className="skeleton-stack">
                    <Skeleton style={{ width: 160, height: 13 }} />
                    <Skeleton style={{ width: "68%", height: 11 }} />
                </div>
            </div>
            <TableSkeleton columns={columns} />
        </div>
    );
}

function PackagesSkeleton() {
    return (
        <div className="admin-stack">
            <div className="admin-note">
                <div className="skeleton-stack">
                    <Skeleton style={{ width: 160, height: 13 }} />
                    <Skeleton style={{ width: "68%", height: 11 }} />
                </div>
            </div>
            <div className="admin-catalog-grid">
                <TableSkeleton columns={4} />
                <TableSkeleton columns={5} />
            </div>
        </div>
    );
}

export default function PageSkeleton({ page }: PageSkeletonProps) {
    let content;

    if (page === "Today") {
        content = <ScheduleSkeleton />;
    } else if (page === "Reservations") {
        content = <TableSkeleton filters columns={7} />;
    } else if (page === "Payments") {
        content = <PaymentsSkeleton />;
    } else if (page === "Packages and add-ons") {
        content = <PackagesSkeleton />;
    } else {
        content = <AdminSkeleton columns={5} />;
    }

    return (
        <div
            className="page-skeleton"
            aria-busy="true"
            aria-label={`Loading ${page}`}
        >
            <span className="sr-only">Loading {page}…</span>
            {content}
        </div>
    );
}
