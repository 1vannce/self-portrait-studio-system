"use server";

import { z } from "zod";

import { handleActionError, validationFailure, type ActionResult } from "@/lib/actions";
import { requireAdmin } from "@/lib/auth";
import { ResponseAuditLogDTO } from "@/schemas";
import { getAuditLogsRepo } from "./audit-log.repository";

const paginationSchema = z.strictObject({
    limit: z.number().int().min(1).max(100).default(50),
    offset: z.number().int().min(0).max(100000).default(0),
});

export async function getAuditLogsAction(input: {
    limit?: number;
    offset?: number;
} = {}): Promise<ActionResult<ResponseAuditLogDTO[]>> {
    try {
        await requireAdmin();
        const parsed = paginationSchema.safeParse(input);
        if (!parsed.success) {
            return validationFailure(parsed.error);
        }

        return {
            success: true,
            data: await getAuditLogsRepo(parsed.data.limit, parsed.data.offset),
        };
    } catch (error) {
        return handleActionError(error, {
            fallbackMessage: "Unable to load audit logs. Please try again.",
        });
    }
}
