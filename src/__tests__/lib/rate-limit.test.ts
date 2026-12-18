import { describe, expect, it } from "vitest";

import { createRateLimiter } from "@/lib/rate-limit";

describe("createRateLimiter", () => {
    it("allows up to the limit in a window, then refuses", () => {
        const limiter = createRateLimiter({ limit: 2, windowMs: 1000 });

        expect(limiter.hit("a", 0)).toBe(true);
        expect(limiter.hit("a", 10)).toBe(true);
        expect(limiter.hit("a", 20)).toBe(false);
    });

    it("counts each key on its own", () => {
        const limiter = createRateLimiter({ limit: 1, windowMs: 1000 });

        expect(limiter.hit("a", 0)).toBe(true);
        expect(limiter.hit("b", 0)).toBe(true);
        expect(limiter.hit("a", 1)).toBe(false);
    });

    it("starts a new window once the old one ends", () => {
        const limiter = createRateLimiter({ limit: 1, windowMs: 1000 });

        expect(limiter.hit("a", 0)).toBe(true);
        expect(limiter.hit("a", 999)).toBe(false);
        expect(limiter.hit("a", 1000)).toBe(true);
    });

    it("refuses new keys while full, and frees space once windows end", () => {
        const limiter = createRateLimiter({ limit: 5, windowMs: 1000, maxKeys: 2 });

        expect(limiter.hit("a", 0)).toBe(true);
        expect(limiter.hit("b", 10)).toBe(true);
        expect(limiter.hit("c", 20)).toBe(false);
        // Known keys keep their own count while the map is full.
        expect(limiter.hit("a", 30)).toBe(true);
        // "a" expires at 1000, which makes room for "c".
        expect(limiter.hit("c", 1000)).toBe(true);
    });
});
