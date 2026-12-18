import { getPortalFixtureData } from "../portal.fixture";
import PortalFlow from "./PortalFlow";

/**
 * Server entry for /portal. Phase 1 reads fixture data and public configuration
 * here; Phase 2 will resolve the booking-link token and load server data in this layer.
 */
export default function PortalView() {
    const data = getPortalFixtureData({
        mapboxToken: process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN ?? "",
        messengerUrl: process.env.NEXT_PUBLIC_MESSENGER_URL ?? "https://m.me/",
    });

    return <PortalFlow initialData={data} />;
}
