import type { Page } from "@/components/types/page.types";
import type { BookingMode } from "@/components/types/front-desk.types";
import Icon from "@/components/ui/Icons";
import { formatHeaderDate } from "@/lib/format";
import { useNow } from "@/lib/use-now";

type TopHeaderProps = {
    page: Page;
    onOpenBooking: (mode: BookingMode) => void;
};

export default function TopHeader({
    page,
    onOpenBooking,
}: TopHeaderProps) {
    const now = useNow(30_000);

    return (
        <header className="top-header">
            <div>
                <h1>{page}</h1>
                <p className="today-date" suppressHydrationWarning>{formatHeaderDate(now)}</p>
            </div>
            <div className="header-actions">
                <button
                    type="button"
                    className="button secondary"
                    onClick={() => onOpenBooking("walkin")}
                >
                    <Icon name="user" />
                    Add walk-in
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
