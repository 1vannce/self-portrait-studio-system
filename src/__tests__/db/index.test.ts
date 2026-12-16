import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const postgresMock = vi.hoisted(() =>
    vi.fn(() => ({ __client: "postgres" })),
);
const drizzleMock = vi.hoisted(() => vi.fn((config: unknown) => ({ config })));

vi.mock("postgres", () => ({ default: postgresMock }));
vi.mock("drizzle-orm/postgres-js", () => ({ drizzle: drizzleMock }));

describe("Database client", () => {
    const originalDatabaseUrl = process.env.DATABASE_URL;

    beforeEach(() => {
        vi.clearAllMocks();
        vi.resetModules();
    });

    afterEach(() => {
        if (originalDatabaseUrl === undefined) {
            delete process.env.DATABASE_URL;
        } else {
            process.env.DATABASE_URL = originalDatabaseUrl;
        }
    });

    it("can be imported without DATABASE_URL configured", async () => {
        delete process.env.DATABASE_URL;

        await expect(import("@/db")).resolves.toBeDefined();
        expect(postgresMock).not.toHaveBeenCalled();
    });

    it("requires DATABASE_URL when the client is first used", async () => {
        delete process.env.DATABASE_URL;
        const { getDb } = await import("@/db");

        expect(() => getDb()).toThrow(
            "DATABASE_URL is required to connect to the database.",
        );
        expect(postgresMock).not.toHaveBeenCalled();
    });

    it("creates and caches the client on first use", async () => {
        process.env.DATABASE_URL =
            "postgresql://user:pass@localhost:5432/test";
        const { getDb } = await import("@/db");

        const first = getDb();
        const second = getDb();

        expect(first).toBe(second);
        expect(postgresMock).toHaveBeenCalledOnce();
        expect(postgresMock).toHaveBeenCalledWith(
            "postgresql://user:pass@localhost:5432/test",
            { prepare: false },
        );
        expect(drizzleMock).toHaveBeenCalledOnce();
    });
});
