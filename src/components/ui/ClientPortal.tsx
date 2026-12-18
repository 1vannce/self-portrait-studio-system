"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * Hydration-safe portal to document.body. useSyncExternalStore lets SSR skip
 * the portal and the client render it after hydration without an effect.
 */
const subscribe = () => () => {};

type ClientPortalProps = {
    children: ReactNode;
};

export default function ClientPortal({ children }: ClientPortalProps) {
    const mounted = useSyncExternalStore(
        subscribe,
        () => true,
        () => false,
    );

    if (!mounted) {
        return null;
    }

    return createPortal(children, document.body);
}
