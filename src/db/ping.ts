import { sql } from "drizzle-orm";

import { getDb } from "./index";

const DEFAULT_PING_TIMEOUT_MS = 3_000;

export type DatabasePingResult = {
    connected: boolean;
    latencyMs: number;
    message: string;
};

function connectionErrorMessage(error: unknown): string {
    const message =
        error instanceof Error && error.message
            ? error.message
            : "unknown connection error";

    // Never expose connection strings or credentials in startup logs.
    return message.replace(
        /postgres(?:ql)?:\/\/\S+/gi,
        "postgresql://<redacted>",
    );
}

/**
 * Runs a lightweight `SELECT 1` against the configured database and reports
 * whether the connection is working without throwing.
 */
export async function pingDatabase(
    timeoutMs = DEFAULT_PING_TIMEOUT_MS,
): Promise<DatabasePingResult> {
    const startedAt = Date.now();
    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    try {
        const db = getDb();

        await Promise.race([
            db.execute(sql`select 1`),
            new Promise<never>((_, reject) => {
                timeoutId = setTimeout(() => {
                    reject(
                        new Error(
                            `connection check timed out after ${timeoutMs} ms`,
                        ),
                    );
                }, timeoutMs);
            }),
        ]);

        const latencyMs = Date.now() - startedAt;
        return {
            connected: true,
            latencyMs,
            message: `Database connected successfully (${latencyMs} ms).`,
        };
    } catch (error) {
        const latencyMs = Date.now() - startedAt;
        return {
            connected: false,
            latencyMs,
            message: `Database is not connected: ${connectionErrorMessage(error)}`,
        };
    } finally {
        if (timeoutId !== undefined) {
            clearTimeout(timeoutId);
        }
    }
}

/** Logs a clear startup message showing whether the database is reachable. */
export async function logDatabaseConnectionStatus(
    timeoutMs?: number,
): Promise<DatabasePingResult> {
    const result = await pingDatabase(timeoutMs);

    if (result.connected) {
        console.info(`[database] ${result.message}`);
    } else {
        console.warn(`[database] ${result.message}`);
        console.info(
            "[database] Check that the database server is running and DATABASE_URL is configured correctly.",
        );
    }

    return result;
}
