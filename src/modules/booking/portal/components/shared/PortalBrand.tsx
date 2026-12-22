import BrandLogo from "@/components/ui/BrandLogo";

import styles from "../../portal.module.css";

export default function PortalBrand() {
    return (
        <div className={styles.brandWrap}>
            <BrandLogo className={styles.logoBadge} />
        </div>
    );
}
