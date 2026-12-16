import type { Page } from "@/components/types/page.types";
import type { BookingMode, Role } from "@/components/types/front-desk.types";
import Icon from "@/components/ui/Icons";
import { formatHeaderDate } from "@/lib/format";

import { getPageOverline } from "./navigation";

type TopHeaderProps = {
    page: Page;
    role: Role;
    now: Date;
    onOpenBooking: (mode: BookingMode) => void;
};

export default function TopHeader({
    page,
    role,
    now,
    onOpenBooking,
}: TopHeaderProps) {
    return (
        <header className="top-header">
            <div>
                <p className="overline">{getPageOverline(page, role)}</p>
                <h1>{page}</h1>
                <p className="today-date">{formatHeaderDate(now)}</p>
            </div>
            <div className="header-actions">
                <button
                    type="button"
                    className="button secondary"
                    onClick={() => onOpenBooking("walkin")}
                >
                    <Icon name="user" />
                    Walk-in guest
                </button>
                <button
                    type="button"
                    className="button primary"
                    onClick={() => onOpenBooking("reservation")}
                >
                    <Icon name="plus" />
                    New reservation
                </button>
            </div>
        </header>
    );
}
