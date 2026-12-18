import { loadPortal } from "../portal.loader";
import PortalFlow from "./PortalFlow";
import PortalNotice from "./PortalNotice";

/**
 * Server entry for /portal. It checks the personal booking-link token and
 * loads the catalog and availability before rendering the client flow.
 */
type PortalViewProps = {
    token: string | string[] | undefined;
};

export default async function PortalView({ token }: PortalViewProps) {
    const result = await loadPortal(token);

    if (result.status !== "ready") {
        return (
            <PortalNotice
                kind={result.status}
                messengerUrl={process.env.NEXT_PUBLIC_MESSENGER_URL ?? "https://m.me/"}
            />
        );
    }

    return <PortalFlow initialData={result.data} token={result.token} />;
}
