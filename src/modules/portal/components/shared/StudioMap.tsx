"use client";

import { divIcon } from "leaflet";
import { MapContainer, Marker, TileLayer, ZoomControl } from "react-leaflet";

import "leaflet/dist/leaflet.css";

type StudioMapProps = {
    position: [number, number];
    token: string;
    onMarkerClick: () => void;
};

/**
 * Browser-only Leaflet map. The marker class stays global because Leaflet
 * creates that DOM outside React, where CSS Module hashing cannot reach it.
 */
const studioMarker = divIcon({
    className: "studio-marker-shell",
    html: '<span class="studio-marker"><span>OH</span></span>',
    iconSize: [42, 50],
    iconAnchor: [21, 47],
});

export default function StudioMap({
    position,
    token,
    onMarkerClick,
}: StudioMapProps) {
    const tileUrl = `https://api.mapbox.com/styles/v1/mapbox/light-v11/tiles/512/{z}/{x}/{y}@2x?access_token=${token}`;

    return (
        <MapContainer
            center={position}
            zoom={16}
            scrollWheelZoom={false}
            zoomControl={false}
            attributionControl
        >
            <TileLayer
                attribution='&copy; <a href="https://www.mapbox.com/about/maps/">Mapbox</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url={tileUrl}
                tileSize={512}
                zoomOffset={-1}
            />
            <ZoomControl position="topright" />
            <Marker
                position={position}
                icon={studioMarker}
                eventHandlers={{ click: onMarkerClick }}
            />
        </MapContainer>
    );
}
