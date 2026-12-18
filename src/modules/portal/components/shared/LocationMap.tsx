"use client";

import dynamic from "next/dynamic";
import { MapPin } from "lucide-react";

import styles from "../../portal.module.css";

/**
 * Leaflet touches window on import, so the map loads only on the client.
 * When no public Mapbox token is configured, show the address fallback instead.
 */
const StudioMap = dynamic(() => import("./StudioMap"), {
    ssr: false,
    loading: () => <div className={styles.mapPlaceholder}>Loading map…</div>,
});

type LocationMapProps = {
    position: [number, number];
    token: string;
    onMarkerClick: () => void;
};

export default function LocationMap({
    position,
    token,
    onMarkerClick,
}: LocationMapProps) {
    if (!token) {
        return (
            <div className={styles.mapFallback}>
                <MapPin size={22} />
                <span>Map preview unavailable. Use the studio address below.</span>
            </div>
        );
    }

    return (
        <StudioMap
            position={position}
            token={token}
            onMarkerClick={onMarkerClick}
        />
    );
}
