import type { AddonRecord } from "@/components/types/front-desk.types";
import EmptyState from "@/components/ui/EmptyState";
import Icon from "@/components/ui/Icons";

type AddonsPanelProps = {
    addons: AddonRecord[];
    onToggleAddon: (addonId: string) => void;
    notify: (message: string, undo?: () => void) => void;
};

function activeBadgeClass(isActive: boolean): string {
    if (isActive) {
        return "badge active-badge";
    }

    return "badge inactive-badge";
}

function activeLabel(isActive: boolean): string {
    if (isActive) {
        return "Active";
    }

    return "Inactive";
}

function toggleButtonClass(isActive: boolean): string {
    if (isActive) {
        return "table-button";
    }

    return "table-button primary-small";
}

export default function AddonsPanel({
    addons,
    onToggleAddon,
    notify,
}: AddonsPanelProps) {
    let addonsContent = (
        <EmptyState
            icon="packages"
            title="No add-ons yet"
            description="Add-ons added to the catalog will appear here for reservation extras."
        />
    );

    if (addons.length > 0) {
        addonsContent = (
            <div className="table-wrap">
                <table className="catalog-table addon-table">
                    <thead>
                        <tr>
                            <th>Add-on</th>
                            <th>Price</th>
                            <th>Unit</th>
                            <th>Quantity</th>
                            <th>Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        {addons.map((item) => (
                            <tr key={item.id}>
                                <td>
                                    <strong>{item.name}</strong>
                                    <small>{item.description}</small>
                                </td>
                                <td>
                                    <span className="catalog-price">
                                        ₱{item.price}
                                    </span>
                                </td>
                                <td>{item.unit}</td>
                                <td>
                                    <span
                                        className={activeBadgeClass(
                                            item.allowsQuantity,
                                        )}
                                    >
                                        {activeLabel(item.allowsQuantity)}
                                    </span>
                                </td>
                                <td>
                                    <button
                                        type="button"
                                        className={toggleButtonClass(
                                            item.isActive,
                                        )}
                                        onClick={() => onToggleAddon(item.id)}
                                    >
                                        {activeLabel(item.isActive)}
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        );
    }

    return (
        <section className="page-card card catalog-card addon-card">
            <header className="page-card-head">
                <div>
                    <h2>Add-ons</h2>
                    <p>Optional extras for reservations.</p>
                </div>
                <button
                    type="button"
                    className="table-button catalog-add"
                    onClick={() => notify("Add-on editor is not wired yet")}
                >
                    <Icon name="plus" />
                    Add add-on
                </button>
            </header>
            {addonsContent}
        </section>
    );
}
