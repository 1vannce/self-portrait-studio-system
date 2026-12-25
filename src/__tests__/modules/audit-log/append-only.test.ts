// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import * as actions from "@/modules/audit-log/audit-log.actions";
import * as repository from "@/modules/audit-log/audit-log.repository";
import * as service from "@/modules/audit-log/audit-log.service";

const srcDir = path.resolve(__dirname, "../../..");

function sourceFiles(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            if (entry.name === "__tests__") {
                return [];
            }
            return sourceFiles(fullPath);
        }
        if (/\.(ts|tsx|sql)$/.test(entry.name)) {
            return [fullPath];
        }
        return [];
    });
}

/** Whether source code changes or removes rows of the audit log. */
function changesAuditLog(source: string): boolean {
    const aliases = Array.from(
        source.matchAll(/\bauditLogs\s+as\s+(\w+)/g),
        (match) => match[1],
    );
    const table = `(?:\\w+\\.)*(?:${["auditLogs", ...aliases].join("|")})\\b`;

    const drizzleCall = new RegExp(
        `\\.\\s*(?:update|delete)\\s*\\(\\s*${table}`,
    );
    const upsert = new RegExp(
        `\\.insert\\s*\\(\\s*${table}[^;]*onConflictDoUpdate`,
    );
    const rawSql = new RegExp(
        `\\b(?:update|delete\\s+from|truncate(?:\\s+table)?)\\s+(?:only\\s+)?(?:"?public"?\\.)?(?:"?audit_logs\\b|\\$\\{\\s*${table})`,
        "i",
    );

    return [drizzleCall, upsert, rawSql].some((pattern) =>
        pattern.test(source),
    );
}

describe("Audit log is append-only", () => {
    it("exports only insert and read functions", () => {
        // A new file or export must be added here, after checking that it
        // cannot change or remove an entry.
        const files = readdirSync(path.join(srcDir, "modules/audit-log"), {
            withFileTypes: true,
        })
            .filter((entry) => entry.isFile())
            .map((entry) => entry.name);

        expect(files.sort()).toEqual([
            "audit-log.actions.ts",
            "audit-log.repository.ts",
            "audit-log.service.ts",
        ]);
        expect(Object.keys(actions)).toEqual(["getAuditLogsAction"]);
        expect(Object.keys(repository).sort()).toEqual([
            "getAuditLogsRepo",
            "insertAuditLogRepo",
        ]);
        expect(Object.keys(service)).toEqual(["getAuditLogs"]);
    });

    it("is never updated or deleted by code in src", () => {
        const files = sourceFiles(srcDir);
        expect(files).toContain(
            path.join(srcDir, "modules/audit-log/audit-log.repository.ts"),
        );

        const offenders = files.filter((file) =>
            changesAuditLog(readFileSync(file, "utf8")),
        );

        expect(offenders).toEqual([]);
    });

    it.each([
        "await db.update(auditLogs).set({ action })",
        "await tx\n    .delete(auditLogs)\n    .where(match)",
        "await db.delete(schema.auditLogs)",
        'import { auditLogs as log } from "@/db/schemas"; db.delete(log)',
        "db.insert(auditLogs).values(row).onConflictDoUpdate({ set })",
        "sql`DELETE FROM ${auditLogs}`",
        'sql`update "public"."audit_logs" set action = 1`',
        "TRUNCATE TABLE audit_logs",
    ])("catches %s", (source) => {
        expect(changesAuditLog(source)).toBe(true);
    });

    it.each([
        "await db.insert(auditLogs).values(input).returning()",
        "await db.select().from(auditLogs)",
        "await db.update(staff).set(values); await insertAuditLogRepo(entry)",
        "await db.delete(blockedDates)",
    ])("allows %s", (source) => {
        expect(changesAuditLog(source)).toBe(false);
    });
});
