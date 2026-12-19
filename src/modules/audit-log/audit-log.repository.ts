import "server-only";

import { desc } from "drizzle-orm";

import { getDb, type DatabaseExecutor } from "@/db";
import { auditLogs } from "@/db/schemas";
import {
    CreateAuditLogDTO,
    ResponseAuditLogDTO,
    type CreateAuditLogDTO as CreateAuditLogInput,
} from "@/schemas";

export async function insertAuditLogRepo(
    auditData: CreateAuditLogInput,
    executor: DatabaseExecutor = getDb(),
): Promise<ResponseAuditLogDTO> {
    const input = CreateAuditLogDTO.parse(auditData);
    const [created] = await executor
        .insert(auditLogs)
        .values(input)
        .returning();

    return ResponseAuditLogDTO.parse(created);
}

export async function getAuditLogsRepo(
    limit = 50,
    offset = 0,
    executor: DatabaseExecutor = getDb(),
): Promise<ResponseAuditLogDTO[]> {
    const audits = await executor
        .select()
        .from(auditLogs)
        .orderBy(desc(auditLogs.createdAt), desc(auditLogs.id))
        .limit(limit)
        .offset(offset);

    return audits.map((audit) => ResponseAuditLogDTO.parse(audit));
}
