"use client";

import {
    formatPeso,
    getBookingTotal,
    getExtraGuestTotal,
    getSelectedAddons,
    getSessionPrice,
} from "../../portal.pricing";
import type {
    PortalAddon,
    PortalDraft,
    PortalPackage,
} from "../../portal.types";
import styles from "../../portal.module.css";

type PriceBreakdownProps = {
    pack: PortalPackage;
    draft: PortalDraft;
    addons: PortalAddon[];
};

export default function PriceBreakdown({
    pack,
    draft,
    addons,
}: PriceBreakdownProps) {
    const sessionPrice = getSessionPrice(pack, draft.extended);
    const extras = getExtraGuestTotal(pack, draft.guests);
    const selectedAddons = getSelectedAddons(addons, draft.addonIds);
    const total = getBookingTotal(pack, draft, addons);

    return (
        <section className={styles.priceCard}>
            <h2>Price breakdown</h2>
            <div>
                <span>{pack.name}</span>
                <strong>{formatPeso(sessionPrice)}</strong>
            </div>
            {renderExtraLine(extras)}
            {selectedAddons.map((addon) => (
                <div key={addon.id}>
                    <span>{addon.name}</span>
                    <strong>{formatPeso(addon.price)}</strong>
                </div>
            ))}
            <div className={styles.totalRow}>
                <span>
                    <strong>Total</strong>
                    <small>Paid after your session</small>
                </span>
                <strong>{formatPeso(total)}</strong>
            </div>
            <p>Pay by cash, GCash, Maya, or GoTyme at the studio.</p>
        </section>
    );
}

function renderExtraLine(extras: number) {
    if (extras <= 0) {
        return null;
    }

    return (
        <div>
            <span>Additional guests</span>
            <strong>{formatPeso(extras)}</strong>
        </div>
    );
}
