import Icon from "@/components/ui/Icons";
import { Status } from "@/components/types/status.types";

export default function StatusBadge({ status }: { status: Status }) {
    return (
        <span
            className={`badge status-${status.toLowerCase().replace(" ", "-")}`}
        >
            {status === "Completed" && <Icon name="check" />}
            {status}
        </span>
    );
}
