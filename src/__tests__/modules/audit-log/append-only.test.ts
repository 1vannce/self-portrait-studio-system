// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import * as actions from "@/modules/audit-log/audit-log.actions";
import * as repository from "@/modules/audit-log/audit-log.repository";
import * as service from "@/modules/audit-log/audit-log.service";

const srcDir = path.resolve(__dirname, "../../..");
const migrationsDir = path.resolve(srcDir, "../drizzle");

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
    // `import { auditLogs as log }` and `const { auditLogs: log } = schema`.
    const aliases = Array.from(
        source.matchAll(
            /\bauditLogs\s+as\s+(\w+)|\{[^{}]*\bauditLogs\s*:\s*(\w+)[^{}]*\}\s*=/g,
        ),
        (match) => match[1] ?? match[2],
    );
    const table = `(?:\\w+\\.)*(?:${["auditLogs", ...aliases].join("|")})\\b`;

    const drizzleCall = new RegExp(
        `\\.\\s*(?:update|delete)\\s*\\(\\s*${table}`,
    );
    const upsert = new RegExp(
        `\\.insert\\s*\\(\\s*${table}[^;]*onConflictDoUpdate`,
    );
    const rawSql = new RegExp(
        `\\b(?:update|delete\\s+from)\\s+(?:only\\s+)?(?:"?public"?\\.)?(?:"?audit_logs\\b|\\$\\{\\s*${table})`,
        "i",
    );
    // TRUNCATE takes a list of tables, and CASCADE reaches the audit log
    // through its foreign key.
    const truncate = new RegExp(
        `\\btruncate\\s+[\\w".\\s,\\x24{}]*?(?:\\baudit_?logs\\b|\\bcascade\\b)`,
        "i",
    );

    return [drizzleCall, upsert, rawSql, truncate].some((pattern) =>
        pattern.test(source),
    );
}

describe("Audit log is append-only", () => {
    it("exports only insert and read functions", () => {
        // A new file or export must be added here, after checking that it
        // cannot change or remove an entry.
        const moduleDir = path.join(srcDir, "modules/audit-log");
        const files = sourceFiles(moduleDir).map((file) =>
            path.relative(moduleDir, file).replaceAll(path.sep, "/"),
        );

        expect(files.sort()).toEqual([
            "audit-log.actions.ts",
            "audit-log.repository.ts",
            "audit-log.service.ts",
            "components/AuditLogView.tsx",
        ]);
        expect(Object.keys(actions)).toEqual(["getAuditLogsAction"]);
        expect(Object.keys(repository).sort()).toEqual([
            "getAuditLogsRepo",
            "insertAuditLogRepo",
        ]);
        expect(Object.keys(service)).toEqual(["getAuditLogs"]);
    });

    it("is never updated or deleted by app code or migrations", () => {
        const migrations = sourceFiles(migrationsDir);
        expect(migrations.length).toBeGreaterThan(0);
        const files = [...sourceFiles(srcDir), ...migrations];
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
        "TRUNCATE customers, audit_logs",
        "TRUNCATE staff CASCADE",
        "const { auditLogs: log } = schema; await db.delete(log)",
    ])("catches %s", (source) => {
        expect(changesAuditLog(source)).toBe(true);
    });

    it.each([
        "await db.insert(auditLogs).values(input).returning()",
        "await db.select().from(auditLogs)",
        "await db.update(staff).set(values); await insertAuditLogRepo(entry)",
        "await db.delete(blockedDates)",
        "const tables = { auditLogs: schema.auditLogs }; db.delete(schema.staff)",
        '<p className="truncate">{entry.tableName}</p>',
    ])("allows %s", (source) => {
        expect(changesAuditLog(source)).toBe(false);
    });
});
