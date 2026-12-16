import "server-only";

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
