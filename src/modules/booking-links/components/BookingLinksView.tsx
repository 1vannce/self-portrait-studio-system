"use client";

import { useEffect, useState, type ReactNode } from "react";

import { useFrontDesk } from "@/components/shell/useFrontDesk";
import EmptyState from "@/components/ui/EmptyState";
import PageSkeleton from "@/components/ui/PageSkeleton";
import type { ActionResult } from "@/lib/actions";
import { getAllCustomersAction } from "@/modules/customers/customers.actions";
import type { ResponseCustomerDTO } from "@/schemas";

import {
    createCustomerBookingLinkAction,
    type CustomerBookingLink,
} from "../booking-links.actions";
import BookingLinkDialog from "./BookingLinkDialog";

const PAGE_SIZE = 12;

type CreatedLink = { customerName: string; link: CustomerBookingLink };

/** Matches a name, email, or mobile number, however the number is typed. */
function matchesSearch(customer: ResponseCustomerDTO, search: string): boolean {
    const text = search.trim().toLowerCase();
    if (
        customer.fullName.toLowerCase().includes(text) ||
        customer.email.toLowerCase().includes(text)
    ) {
        return true;
    }
    if (customer.mobile === null || !/^[+\d()\-\s]+$/.test(text)) {
        return false;
    }

    // Mobile numbers are stored as 0917…, so +63 917… has to become that too.
    const mobile = text.replace(/[^+\d]/g, "").replace(/^\+?63(?=9)/, "0");
    return mobile !== "" && customer.mobile.includes(mobile);
}

export default function BookingLinksView() {
    const { version, notify } = useFrontDesk();
    const [customers, setCustomers] = useState<ResponseCustomerDTO[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [attempt, setAttempt] = useState(0);
    const [search, setSearch] = useState("");
    const [page, setPage] = useState(1);
    const [pendingId, setPendingId] = useState<string | null>(null);
    const [created, setCreated] = useState<CreatedLink | null>(null);

    // `version` changes when staff add a reservation, which can add a customer.
    useEffect(() => {
        let active = true;

        async function loadCustomers() {
            let message = "Unable to load customers. Please try again.";
            try {
                const result = await getAllCustomersAction();
                if (!active) {
                    return;
                }
                if (result.success) {
                    setCustomers(result.data);
                    setLoadError(null);
                    setLoading(false);
                    return;
                }
                message = result.error;
            } catch {
                if (!active) {
                    return;
                }
            }
            setLoadError(message);
            setLoading(false);
        }

        void loadCustomers();
        return () => {
            active = false;
        };
    }, [attempt, version]);

    function retryLoad() {
        setLoading(true);
        setLoadError(null);
        setAttempt((value) => value + 1);
    }

    async function handleCreate(customer: ResponseCustomerDTO) {
        if (pendingId !== null) {
            return;
        }
        setPendingId(customer.id);

        let result: ActionResult<CustomerBookingLink>;
        try {
            result = await createCustomerBookingLinkAction(customer.id);
        } catch {
            setPendingId(null);
            notify("Unable to create the booking link. Please try again.");
            return;
        }

        setPendingId(null);
        if (!result.success) {
            notify(result.error);
            return;
        }
        setCreated({ customerName: customer.fullName, link: result.data });
    }

    if (loading) {
        return <PageSkeleton page="Booking links" />;
    }
    if (loadError) {
        return (
            <div role="alert">
                <EmptyState
                    icon="user"
                    title="Unable to load customers"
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
    }

    const visible = customers.filter((item) => matchesSearch(item, search));
    const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
    const currentPage = Math.min(page, totalPages);
    const pageStart = (currentPage - 1) * PAGE_SIZE;
    const rows = visible.slice(pageStart, pageStart + PAGE_SIZE);

    let content: ReactNode;
    if (rows.length > 0) {
        content = (
            <div className="table-wrap">
                <table>
                    <thead>
                        <tr>
                            <th>Customer</th>
                            <th>Mobile</th>
                            <th>Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((customer) => (
                            <tr key={customer.id}>
                                <td>
                                    <strong>{customer.fullName}</strong>
                                    <small>{customer.email}</small>
                                </td>
                                <td>{customer.mobile ?? "None"}</td>
                                <td>
                                    <button
                                        type="button"
                                        className="table-button"
                                        aria-label={`Create link for ${customer.fullName}`}
                                        aria-busy={pendingId === customer.id}
                                        disabled={pendingId !== null}
                                        onClick={() =>
                                            void handleCreate(customer)
                                        }
                                    >
                                        Create link
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        );
    } else if (customers.length === 0) {
        content = (
            <EmptyState
                icon="user"
                title="No customers yet"
                description="Customers appear here after their first reservation or walk-in."
            />
        );
    } else {
        content = (
            <EmptyState
                icon="user"
                title="No customers match this search"
                description="Try another name, email, or mobile number. Someone new can be added with New reservation."
            />
        );
    }

    let dialog = null;
    if (created) {
        dialog = (
            <BookingLinkDialog
                customerName={created.customerName}
                link={created.link}
                onClose={() => setCreated(null)}
            />
        );
    }

    return (
        <div className="admin-stack">
            <section className="page-card card booking-links-card">
                <header className="page-card-head">
                    <div>
                        <h2>Customers</h2>
                        <p>
                            Create a personal link, then send it to the customer
                            yourself. It works for one booking within 24 hours.
                        </p>
                    </div>
                    <div className="field booking-links-search">
                        <label htmlFor="customer-search">Search customers</label>
                        <input
                            id="customer-search"
                            type="search"
                            autoComplete="off"
                            placeholder="Name, email, or mobile"
                            value={search}
                            onChange={(event) => {
                                setSearch(event.target.value);
                                setPage(1);
                            }}
                        />
                    </div>
                </header>
                {content}
                <footer className="reservations-pagination">
                    <span aria-live="polite">
                        Page {currentPage} of {totalPages}
                    </span>
                    <div className="reservations-pagination-controls">
                        <button
                            type="button"
                            className="button secondary"
                            disabled={currentPage <= 1}
                            onClick={() => setPage(currentPage - 1)}
                        >
                            Previous
                        </button>
                        <button
                            type="button"
                            className="button secondary"
                            disabled={currentPage >= totalPages}
                            onClick={() => setPage(currentPage + 1)}
                        >
                            Next
                        </button>
                    </div>
                </footer>
            </section>
            {dialog}
        </div>
    );
}
