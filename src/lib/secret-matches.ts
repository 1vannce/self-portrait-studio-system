import "server-only";

import { createHash, timingSafeEqual } from "node:crypto";

/** Compares a shared secret without showing, by timing, how close a guess is. */
export function secretMatches(
    expected: string,
    provided: string | null,
): boolean {
    if (!provided) {
        return false;
    }

    // Hash both values so the comparison is fixed-length and timing-safe.
    const expectedHash = createHash("sha256").update(expected).digest();
    const providedHash = createHash("sha256").update(provided).digest();
    return timingSafeEqual(expectedHash, providedHash);
}
