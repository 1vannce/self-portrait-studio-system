import "server-only";

import type { ResponseAuditLogDTO } from "@/schemas";

import { getAuditLogsRepo } from "./audit-log.repository";

/**
 * Audit entries, newest first. The log is append-only, so this service only
 * reads. Each module writes its entry inside its own transaction.
 */
export async function getAuditLogs(
    limit?: number,
    offset?: number,
): Promise<ResponseAuditLogDTO[]> {
    return getAuditLogsRepo(limit, offset);
}
