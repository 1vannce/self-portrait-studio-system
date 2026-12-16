import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import * as schema from "./schemas";

function createDb() {
    const connectionString = process.env.DATABASE_URL;

    if (!connectionString) {
        throw new Error(
            "DATABASE_URL is required to connect to the database.",
        );
    }

    const client = postgres(connectionString, { prepare: false });

    return drizzle({ client, schema });
}

let database: ReturnType<typeof createDb> | undefined;

export function getDb() {
    if (database) {
        return database;
    }

    database = createDb();
    return database;
}

export type Database = ReturnType<typeof getDb>;
export type DbTransaction = Parameters<
    Parameters<Database["transaction"]>[0]
>[0];
export type DatabaseExecutor = Database | DbTransaction;
