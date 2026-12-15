import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import * as schema from "./schemas";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
    throw new Error("DATABASE_URL is required to connect to the database.");
}

const client = postgres(connectionString, { prepare: false });

export const db = drizzle({ client, schema });

export type Database = typeof db;
export type DbTransaction = Parameters<
    Parameters<typeof db.transaction>[0]
>[0];
export type DatabaseExecutor = Database | DbTransaction;
