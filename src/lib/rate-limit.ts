import "server-only";

import { headers } from "next/headers";

/**
 * A fixed-window rate limiter kept in server memory. Each server instance
 * keeps its own counts, so on a platform that runs several instances the real
 * limit is a multiple of `limit`. That is enough to slow down guessing on the
 * public booking portal; a shared store would be needed for a hard limit.
 */
export type RateLimiter = {
    /** Counts one hit for `key` and returns false once the key is over its limit. */
    hit: (key: string, now?: number) => boolean;
};

type Window = { count: number; resetAt: number };

const DEFAULT_MAX_KEYS = 10_000;

export function createRateLimiter(options: {
    limit: number;
    windowMs: number;
    /** Most keys tracked at once. When full, new keys are refused (fail closed). */
    maxKeys?: number;
}): RateLimiter {
    const maxKeys = options.maxKeys ?? DEFAULT_MAX_KEYS;
    // Every window lasts the same time and a new window is always appended,
    // so the map stays ordered by `resetAt` and expired keys sit at the front.
    const windows = new Map<string, Window>();

    function sweep(now: number) {
        for (const [key, window] of windows) {
            if (window.resetAt > now) {
                return;
            }
            windows.delete(key);
        }
    }

    return {
        hit(key, now = Date.now()) {
            sweep(now);
            let window = windows.get(key);
            if (!window) {
                if (windows.size >= maxKeys) {
                    return false;
                }
                window = { count: 0, resetAt: now + options.windowMs };
                windows.set(key, window);
            }
            window.count += 1;
            return window.count <= options.limit;
        },
    };
}

/**
 * The caller's IP address from the proxy headers, or "unknown". Use it only
 * as a rate-limit key: the header can be spoofed where no trusted proxy sets it.
 */
export async function getClientIp(): Promise<string> {
    const list = await headers();
    const forwarded = list.get("x-forwarded-for");
    if (forwarded) {
        const first = forwarded.split(",")[0].trim();
        if (first) {
            return first;
        }
    }
    const realIp = list.get("x-real-ip");
    if (realIp) {
        return realIp.trim();
    }
    return "unknown";
}
