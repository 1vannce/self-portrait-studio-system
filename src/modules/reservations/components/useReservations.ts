"use client";

import { useEffect, useState } from "react";

import type { ActionResult } from "@/lib/actions";
import type { ReservationReadDTO } from "@/schemas";

type Load = () => Promise<ActionResult<ReservationReadDTO[]>>;

type Options = {
    /** Changes when something elsewhere added a reservation, to load again. */
    version: number;
    /** How often to load again, so new Messenger bookings show up. */
    refreshMs?: number;
};

/** Loads reservations, keeps them fresh, and applies changes made on screen. */
export function useReservations(load: Load, { version, refreshMs }: Options) {
    const [reservations, setReservations] = useState<ReservationReadDTO[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let active = true;

        async function read(background: boolean) {
            let message = "Unable to load reservations. Please try again.";
            try {
                const result = await load();
                if (!active) {
                    return;
                }
                if (result.success) {
                    setReservations(result.data);
                    setError(null);
                    setLoading(false);
                    return;
                }
                message = result.error;
            } catch {
                if (!active) {
                    return;
                }
            }
            // A failed background refresh keeps the last list on screen.
            if (!background) {
                setError(message);
            }
            setLoading(false);
        }

        void read(false);

        let timer: number | undefined;
        if (refreshMs) {
            timer = window.setInterval(() => void read(true), refreshMs);
        }
        return () => {
            active = false;
            window.clearInterval(timer);
        };
    }, [attempt, load, refreshMs, version]);

    function retry() {
        setLoading(true);
        setError(null);
        setAttempt((value) => value + 1);
    }

    /** Loads again behind an open dialog. A failure keeps the list on screen. */
    async function refresh() {
        try {
            const result = await load();
            if (result.success) {
                setReservations(result.data);
            }
        } catch {
            // The dialog already shows why the change was refused.
        }
    }

    function replace(updated: ReservationReadDTO) {
        setReservations((items) =>
            items.map((item) => {
                if (item.id === updated.id) {
                    return updated;
                }
                return item;
            }),
        );
    }

    return { reservations, loading, error, retry, refresh, replace };
}
