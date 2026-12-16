import type { ReactNode } from "react";

import Icon from "@/components/ui/Icons";

type EmptyStateProps = {
    icon: string;
    title: string;
    description: string;
    action?: ReactNode;
    compact?: boolean;
};

export default function EmptyState({
    icon,
    title,
    description,
    action,
    compact,
}: EmptyStateProps) {
    let stateClass = "empty-state";
    if (compact) {
        stateClass += " compact";
    }

    let actionNode = null;
    if (action) {
        actionNode = <div className="empty-state-action">{action}</div>;
    }

    return (
        <div className={stateClass}>
            <span className="empty-state-icon">
                <Icon name={icon} />
            </span>
            <strong>{title}</strong>
            <p>{description}</p>
            {actionNode}
        </div>
    );
}
