"use client";

import dynamic from "next/dynamic";

import styles from "../../portal.module.css";

/** Leaflet touches window on import, so the map loads only on the client. */
const LocationMap = dynamic(() => import("./StudioMap"), {
    ssr: false,
    loading: () => <div className={styles.mapPlaceholder}>Loading map…</div>,
});

export default LocationMap;
