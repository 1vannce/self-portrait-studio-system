import { afterEach, describe, expect, it, vi } from "vitest";

const executeMock = vi.hoisted(() => vi.fn());

vi.mock("@/db/index", () => ({
  getDb: () => ({ execute: executeMock }),
}));

import { logDatabaseConnectionStatus, pingDatabase } from "@/db/ping";

describe("Database pinger", () => {
  afterEach(() => {
    executeMock.mockReset();
    vi.restoreAllMocks();
  });

  it("reports a successful connection with latency", async () => {
    executeMock.mockResolvedValue([{ "?column?": 1 }]);

    const result = await pingDatabase();

    expect(executeMock).toHaveBeenCalledTimes(1);
    expect(result.connected).toBe(true);
    expect(result.latencyMs).toBeGreaterThanOrEqual(0);
    expect(result.message).toMatch(/^Database connected successfully \(\d+ ms\)\.$/);
  });

  it("reports a failed connection without throwing", async () => {
    executeMock.mockRejectedValue(new Error("connect ECONNREFUSED 127.0.0.1:5432"));

    const result = await pingDatabase();

    expect(result.connected).toBe(false);
    expect(result.message).toContain(
      "Database is not connected: connect ECONNREFUSED 127.0.0.1:5432",
    );
  });

  it("times out a hanging connection check", async () => {
    executeMock.mockReturnValue(new Promise(() => {}));

    const result = await pingDatabase(10);

    expect(result.connected).toBe(false);
    expect(result.message).toContain("connection check timed out after 10 ms");
  });

  it("redacts connection strings from error messages", async () => {
    executeMock.mockRejectedValue(
      new Error("failed postgresql://admin:secret@db.example.com:5432/postgres"),
    );

    const result = await pingDatabase();

    expect(result.message).not.toContain("secret");
    expect(result.message).toContain("postgresql://<redacted>");
  });

  it("logs a clear connected or not connected startup message", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    executeMock.mockResolvedValueOnce([{ "?column?": 1 }]);
    const connected = await logDatabaseConnectionStatus();
    expect(connected.connected).toBe(true);
    expect(info).toHaveBeenCalledWith(
      expect.stringMatching(/^\[database\] Database connected successfully/),
    );
    expect(warn).not.toHaveBeenCalled();

    info.mockClear();
    executeMock.mockRejectedValueOnce(new Error("connection refused"));
    const disconnected = await logDatabaseConnectionStatus();
    expect(disconnected.connected).toBe(false);
    expect(warn).toHaveBeenCalledWith(
      "[database] Database is not connected: connection refused",
    );
    expect(info).toHaveBeenCalledWith(
      "[database] Check that the database server is running and DATABASE_URL is configured correctly.",
    );
  });
});
