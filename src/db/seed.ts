import path from "node:path";
import { pathToFileURL } from "node:url";

import { and, eq, isNull } from "drizzle-orm";
import dotenv from "dotenv";

import { ensureStaffAuthUser } from "../lib/supabase-admin";

import { buildSeedData, validateSeedData } from "./seed-data";

dotenv.config({ path: ".env.local", quiet: true });
dotenv.config({ quiet: true });

export type SeedTableSummary = {
    inserted: number;
    skipped: number;
};

export type SeedSummary = Record<keyof ReturnType<typeof buildSeedData>, SeedTableSummary>;

/**
 * Inserts the demo dataset idempotently. Every seed row has a stable UUID, and
 * existing rows are left untouched except for linking a missing staff Auth user
 * id, so re-running the seed never duplicates or overwrites studio data.
 */
export async function seedDatabase(
    now: Date = new Date(),
): Promise<SeedSummary> {
    const data = buildSeedData(now);
    validateSeedData(data);

    const userPassword = process.env.SEEDED_USER_PASSWORD;
    if (!userPassword) {
        throw new Error(
            "SEEDED_USER_PASSWORD is required to seed staff sign-in accounts.",
        );
    }

    const staffAuthUserIds = new Map<string, string>();
    for (const staffMember of data.staff) {
        const authUser = await ensureStaffAuthUser({
            email: staffMember.email,
            password: userPassword,
        });
        staffAuthUserIds.set(staffMember.id, authUser.id);
    }

    const [{ getDb }, schema] = await Promise.all([
        import("./index"),
        import("./schemas"),
    ]);
    const db = getDb();

    const summary: SeedSummary = {
        staff: { inserted: 0, skipped: 0 },
        customers: { inserted: 0, skipped: 0 },
        packages: { inserted: 0, skipped: 0 },
        addons: { inserted: 0, skipped: 0 },
        reservations: { inserted: 0, skipped: 0 },
        reservationAddons: { inserted: 0, skipped: 0 },
        payments: { inserted: 0, skipped: 0 },
        auditLogs: { inserted: 0, skipped: 0 },
        blockedDates: { inserted: 0, skipped: 0 },
    };

    try {
        await db.transaction(async (tx) => {
            async function insertRows(
                key: keyof SeedSummary,
                table:
                    | typeof schema.staff
                    | typeof schema.customers
                    | typeof schema.packages
                    | typeof schema.addons
                    | typeof schema.reservations
                    | typeof schema.reservationAddons
                    | typeof schema.payments
                    | typeof schema.auditLogs
                    | typeof schema.blockedDates,
                rows: unknown[],
            ) {
                if (rows.length === 0) {
                    return;
                }

                const inserted = await tx
                    .insert(table)
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    .values(rows as any)
                    .onConflictDoNothing()
                    .returning({ id: table.id });

                summary[key] = {
                    inserted: inserted.length,
                    skipped: rows.length - inserted.length,
                };
            }

            await insertRows(
                "staff",
                schema.staff,
                data.staff.map((staffMember) => ({
                    ...staffMember,
                    authUserId: staffAuthUserIds.get(staffMember.id),
                })),
            );
            for (const staffMember of data.staff) {
                const authUserId = staffAuthUserIds.get(staffMember.id);
                if (!authUserId) {
                    continue;
                }

                await tx
                    .update(schema.staff)
                    .set({ authUserId })
                    .where(
                        and(
                            eq(schema.staff.id, staffMember.id),
                            isNull(schema.staff.authUserId),
                        ),
                    );
            }
            await insertRows("customers", schema.customers, data.customers);
            await insertRows("packages", schema.packages, data.packages);
            await insertRows("addons", schema.addons, data.addons);
            await insertRows(
                "reservations",
                schema.reservations,
                data.reservations,
            );
            await insertRows(
                "reservationAddons",
                schema.reservationAddons,
                data.reservationAddons,
            );
            await insertRows("payments", schema.payments, data.payments);
            await insertRows("auditLogs", schema.auditLogs, data.auditLogs);
            await insertRows(
                "blockedDates",
                schema.blockedDates,
                data.blockedDates,
            );
        });

        return summary;
    } finally {
        await db.$client.end();
    }
}

function logSummary(summary: SeedSummary): void {
    console.info("Seed complete.");
    for (const [table, counts] of Object.entries(summary)) {
        console.info(
            `- ${table}: ${counts.inserted} inserted, ${counts.skipped} already present`,
        );
    }
}

const isDirectRun =
    process.argv[1] !== undefined &&
    pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isDirectRun) {
    seedDatabase()
        .then((summary) => {
            logSummary(summary);
        })
        .catch((error: unknown) => {
            const message =
                error instanceof Error ? error.message : String(error);
            console.error(`Seed failed: ${message}`);
            process.exitCode = 1;
        });
}
