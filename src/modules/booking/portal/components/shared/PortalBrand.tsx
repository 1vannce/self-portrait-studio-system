import BrandLogo from "@/components/ui/BrandLogo";

import { cx } from "../../portal.utils";
import styles from "../../portal.module.css";

type PortalBrandProps = {
    compact?: boolean;
    className?: string;
};

export default function PortalBrand({
    compact = false,
    className,
}: PortalBrandProps) {
    return (
        <div className={cx(styles.brandWrap, compact && styles.brandCompact, className)}>
            <BrandLogo className={styles.logoBadge} />
            {renderTagline(compact)}
        </div>
    );
}

function renderTagline(compact: boolean) {
    if (compact) {
        return null;
    }

    return <p className={styles.logoTagline}>Timeless memories begin here.</p>;
}
