import type { PackageRecord } from "@/components/types/front-desk.types";
import EmptyState from "@/components/ui/EmptyState";
import Icon from "@/components/ui/Icons";

type PackagesPanelProps = {
    packages: PackageRecord[];
    onTogglePackage: (packageId: string) => void;
    notify: (message: string, undo?: () => void) => void;
};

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

function packagePriceLabel(item: PackageRecord): string {
    if (item.isQuoteOnly) {
        return "Quote-only";
    }

    if (item.price) {
        return `₱${item.price}`;
    }

    return "—";
}

function packageTimingLabel(item: PackageRecord): string {
    if (item.isQuoteOnly) {
        return "Quoted per booking";
    }

    return `${item.sessionMin} min session`;
}

function inclusionParts(inclusions: string): string[] {
    return inclusions
        .split(",")
        .map((part) => part.trim())
        .filter((part) => part.length > 0);
}

export default function PackagesPanel({
    packages,
    onTogglePackage,
    notify,
}: PackagesPanelProps) {
    let packagesContent = (
        <EmptyState
            icon="packages"
            title="No packages yet"
            description="Packages added to the catalog will appear here and become available for booking."
        />
    );

    if (packages.length > 0) {
        packagesContent = (
            <div className="table-wrap">
                <table className="catalog-table">
                    <thead>
                        <tr>
                            <th>Package</th>
                            <th>Inclusions</th>
                            <th>Timing</th>
                            <th>Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        {packages.map((item) => (
                            <tr key={item.id}>
                                <td>
                                    <strong>{item.name}</strong>
                                    <span className="catalog-price">
                                        {packagePriceLabel(item)}
                                    </span>
                                </td>
                                <td>
                                    <div className="package-inclusions">
                                        {inclusionParts(item.inclusions).map(
                                            (part) => (
                                                <span key={part}>{part}</span>
                                            ),
                                        )}
                                    </div>
                                </td>
                                <td>
                                    <div className="catalog-info">
                                        <span>{packageTimingLabel(item)}</span>
                                        <div className="timing-chips">
                                            <span>
                                                {item.includedPax} pax incl.
                                            </span>
                                            <span>Max {item.maxPax} pax</span>
                                        </div>
                                    </div>
                                </td>
                                <td>
                                    <button
                                        type="button"
                                        className={toggleButtonClass(
                                            item.isActive,
                                        )}
                                        onClick={() => onTogglePackage(item.id)}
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
        <section className="page-card card catalog-card package-card">
            <header className="page-card-head">
                <div>
                    <h2>Packages</h2>
                    <p>Session packages available for booking.</p>
                </div>
                <button
                    type="button"
                    className="table-button catalog-add"
                    onClick={() => notify("Package editor is not wired yet")}
                >
                    <Icon name="plus" />
                    Add package
                </button>
            </header>
            {packagesContent}
        </section>
    );
}
