/**
 * Runs once when a Next.js server instance starts. Pings the database so the
 * startup logs clearly show whether it is connected. A failed ping never
 * prevents the server from starting.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }

  if (!process.env.DATABASE_URL) {
    console.warn(
      "[database] Database is not connected: DATABASE_URL is not configured.",
    );
    console.info(
      "[database] Add DATABASE_URL to your environment and restart the server to enable database access.",
    );
    return;
  }

  try {
    const { logDatabaseConnectionStatus } = await import("./db/ping");
    await logDatabaseConnectionStatus();
  } catch (error) {
    const message =
      error instanceof Error && error.message
        ? error.message
        : "unknown connection error";

    console.warn(
      `[database] Database is not connected: ${message.replace(
        /postgres(?:ql)?:\/\/\S+/gi,
        "postgresql://<redacted>",
      )}`,
    );
    console.info(
      "[database] Check that the database server is running and DATABASE_URL is configured correctly.",
    );
  }
}
