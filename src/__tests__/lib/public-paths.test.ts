import { describe, expect, it } from "vitest";

import { isPublicPath } from "@/lib/public-paths";

describe("isPublicPath", () => {
    it("allows the public portal, health, and Botcake booking-link endpoints", () => {
        expect(isPublicPath("/portal")).toBe(true);
        expect(isPublicPath("/api/health")).toBe(true);
        expect(
            isPublicPath("/api/integrations/botcake/booking-link"),
        ).toBe(true);
    });

    it("allows auth routes", () => {
        expect(isPublicPath("/auth")).toBe(true);
        expect(isPublicPath("/auth/login")).toBe(true);
        expect(isPublicPath("/auth/callback")).toBe(true);
    });

    it("keeps workspace routes protected", () => {
        expect(isPublicPath("/today")).toBe(false);
        expect(isPublicPath("/packages")).toBe(false);
        expect(isPublicPath("/portal-preview")).toBe(false);
        expect(isPublicPath("/api/integrations/botcake/other")).toBe(false);
    });
});
