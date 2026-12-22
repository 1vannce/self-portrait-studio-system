import {
    paidCentavosOf,
    peso,
    totalCentavosOf,
} from "@/components/types/currency.types";
import type { Reservation } from "@/components/types/reservation.types";

export default function PaymentBadge({
    reservation,
}: {
    reservation: Reservation;
}) {
    const paid = paidCentavosOf(reservation);
    const balance = totalCentavosOf(reservation) - paid;

    let label: string;
    let kind: "paid" | "partial" | "unpaid" | "later";

    if (balance <= 0) {
        label = "Paid";
        kind = "paid";
    } else if (paid > 0) {
        label = `${peso(balance)} Balance`;
        kind = "partial";
    } else {
        label = `Unpaid ${peso(balance)}`;
        // Customers pay after the session, so nothing is overdue before then.
        kind = "later";
        if (reservation.status === "completed") {
            kind = "unpaid";
        }
    }

    return <span className={`badge pay-${kind}`}>{label}</span>;
}
