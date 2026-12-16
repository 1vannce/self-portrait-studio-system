import type { Panel } from "@/components/types/panel.types";
import type {
    BookingInput,
    BookingMode,
    FrontDeskReservation,
    PackageRecord,
    PaymentInput,
} from "@/components/types/front-desk.types";

import SidePanelBill from "./SidePanelBill";
import SidePanelBooking from "./SidePanelBooking";
import SidePanelDetails from "./SidePanelDetails";
import SidePanelPayment from "./SidePanelPayment";
import SidePanelReschedule from "./SidePanelReschedule";

type SidePanelProps = {
    reservation: FrontDeskReservation;
    panel: Panel;
    bookingMode: BookingMode;
    activePackages: PackageRecord[];
    staffName: string;
    onPanel: (panel: Panel) => void;
    onChange: (reservation: FrontDeskReservation) => void;
    onBook: (input: BookingInput) => void;
    onPayment: (payment: PaymentInput) => void;
    onCloseDraft: () => void;
    notify: (message: string, undo?: () => void) => void;
};

type PanelHeading = {
    overline: string;
    title: string;
    description: string;
};

function bookingLabel(mode: BookingMode): string {
    if (mode === "walkin") {
        return "Walk-in guest";
    }

    return "New reservation";
}

function getPanelHeading(
    reservation: FrontDeskReservation,
    panel: Panel,
    bookingMode: BookingMode,
): PanelHeading {
    if (panel === "booking") {
        return {
            overline: "BOOKING",
            title: bookingLabel(bookingMode),
            description: "Create a booking for an active studio package.",
        };
    }

    if (panel === "payment") {
        return {
            overline: "PAYMENT",
            title: "Record payment",
            description: `${reservation.code} · ${reservation.customerName}`,
        };
    }

    if (panel === "bill") {
        return {
            overline: "RECEIPT",
            title: "Bill & receipt",
            description: `${reservation.code} · ${reservation.customerName}`,
        };
    }

    if (panel === "reschedule") {
        return {
            overline: "RESCHEDULE",
            title: "Move reservation",
            description: `${reservation.code} · ${reservation.customerName}`,
        };
    }

    let guestName = reservation.customerName;
    if (!guestName) {
        guestName = "Guest";
    }

    return {
        overline: reservation.code,
        title: guestName,
        description: `${reservation.packageName} · ${reservation.pax} pax`,
    };
}

export default function SidePanel({
    reservation,
    panel,
    bookingMode,
    activePackages,
    staffName,
    onPanel,
    onChange,
    onBook,
    onPayment,
    onCloseDraft,
    notify,
}: SidePanelProps) {
    const heading = getPanelHeading(reservation, panel, bookingMode);

    let panelBody;
    if (panel === "booking") {
        panelBody = (
            <SidePanelBooking
                mode={bookingMode}
                draft={reservation}
                activePackages={activePackages}
                onBook={onBook}
                onCloseDraft={onCloseDraft}
                notify={notify}
            />
        );
    } else if (panel === "payment") {
        panelBody = (
            <SidePanelPayment
                reservation={reservation}
                onPayment={onPayment}
                onPanel={onPanel}
            />
        );
    } else if (panel === "bill") {
        panelBody = (
            <SidePanelBill
                reservation={reservation}
                onPanel={onPanel}
                notify={notify}
            />
        );
    } else if (panel === "reschedule") {
        panelBody = (
            <SidePanelReschedule
                reservation={reservation}
                onChange={onChange}
                onPanel={onPanel}
                notify={notify}
            />
        );
    } else {
        panelBody = (
            <SidePanelDetails
                reservation={reservation}
                onPanel={onPanel}
                onChange={onChange}
                notify={notify}
            />
        );
    }

    let panelHint = null;
    if (panel !== "booking") {
        panelHint = <p className="panel-hint">Signed in as {staffName}</p>;
    }

    return (
        <aside className="side-panel card">
            <div className="panel-inner">
                <header className="panel-heading">
                    <p className="overline">{heading.overline}</p>
                    <h2>{heading.title}</h2>
                    <p>{heading.description}</p>
                </header>
                {panelBody}
                {panelHint}
            </div>
        </aside>
    );
}
