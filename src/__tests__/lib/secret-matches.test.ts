// @vitest-environment node
import { describe, expect, it } from "vitest";

import { secretMatches } from "@/lib/secret-matches";

describe("secretMatches", () => {
    it("accepts only the exact secret", () => {
        expect(secretMatches("right", "right")).toBe(true);
        expect(secretMatches("right", "wrong")).toBe(false);
        expect(secretMatches("right", "right ")).toBe(false);
        expect(secretMatches("right", "")).toBe(false);
        expect(secretMatches("right", null)).toBe(false);
    });
});
