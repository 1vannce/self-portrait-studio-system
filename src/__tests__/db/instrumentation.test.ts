import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const logDatabaseConnectionStatusMock = vi.hoisted(() => vi.fn());

vi.mock("@/db/ping", () => ({
    logDatabaseConnectionStatus: logDatabaseConnectionStatusMock,
}));

import { register } from "@/instrumentation";

describe("Database startup ping", () => {
    const originalRuntime = process.env.NEXT_RUNTIME;
    const originalDatabaseUrl = process.env.DATABASE_URL;

    beforeEach(() => {
        vi.restoreAllMocks();
        logDatabaseConnectionStatusMock.mockReset();
        process.env.NEXT_RUNTIME = "nodejs";
        process.env.DATABASE_URL = "postgresql://user:pass@localhost:5432/test";
    });

    afterEach(() => {
        if (originalRuntime === undefined) {
            delete process.env.NEXT_RUNTIME;
        } else {
            process.env.NEXT_RUNTIME = originalRuntime;
        }
        if (originalDatabaseUrl === undefined) {
            delete process.env.DATABASE_URL;
        } else {
            process.env.DATABASE_URL = originalDatabaseUrl;
        }
    });

    it("pings the database when the Node.js server starts", async () => {
        logDatabaseConnectionStatusMock.mockResolvedValue({
            connected: true,
            latencyMs: 5,
            message: "Database connected successfully (5 ms).",
        });

        await register();

        expect(logDatabaseConnectionStatusMock).toHaveBeenCalledTimes(1);
    });

    it("logs an informational message when DATABASE_URL is missing", async () => {
        delete process.env.DATABASE_URL;
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        const info = vi.spyOn(console, "info").mockImplementation(() => {});

        await register();

        expect(logDatabaseConnectionStatusMock).not.toHaveBeenCalled();
        expect(warn).toHaveBeenCalledWith(
            "[database] Database is not connected: DATABASE_URL is not configured.",
        );
        expect(info).toHaveBeenCalledWith(
            "[database] Add DATABASE_URL to your environment and restart the server to enable database access.",
        );
    });

    it("does not stop the server if the pinger cannot be loaded", async () => {
        logDatabaseConnectionStatusMock.mockRejectedValue(
            new Error("failed postgresql://user:secret@localhost:5432/test"),
        );
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        const info = vi.spyOn(console, "info").mockImplementation(() => {});

        await expect(register()).resolves.toBeUndefined();

        expect(warn).toHaveBeenCalledWith(
            "[database] Database is not connected: failed postgresql://<redacted>",
        );
        expect(info).toHaveBeenCalledWith(
            "[database] Check that the database server is running and DATABASE_URL is configured correctly.",
        );
    });

    it("skips the ping outside the Node.js runtime", async () => {
        process.env.NEXT_RUNTIME = "edge";

        await register();

        expect(logDatabaseConnectionStatusMock).not.toHaveBeenCalled();
    });
});
