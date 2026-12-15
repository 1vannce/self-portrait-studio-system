import "server-only";

import { getStaffByAuthUserId } from "@/modules/staff/staff.service";
import { uuidSchema, type ResponseStaffDTO } from "@/schemas";

import { ActionError } from "./actions";
import { createClient } from "./server";

export async function requireActiveStaff(): Promise<ResponseStaffDTO> {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getClaims();
    const rawAuthUserId = data?.claims?.sub;

    if (error || typeof rawAuthUserId !== "string") {
        throw new ActionError(
            "UNAUTHORIZED",
            "You must sign in with an active staff account.",
        );
    }

    const parsedAuthUserId = uuidSchema.safeParse(rawAuthUserId);
    if (!parsedAuthUserId.success) {
        throw new ActionError(
            "UNAUTHORIZED",
            "You must sign in with an active staff account.",
        );
    }

    const actor = await getStaffByAuthUserId(parsedAuthUserId.data);
    if (!actor || !actor.isActive) {
        throw new ActionError(
            "UNAUTHORIZED",
            "You must sign in with an active staff account.",
        );
    }

    return actor;
}

export async function requireAdmin(): Promise<ResponseStaffDTO> {
    const actor = await requireActiveStaff();

    if (actor.role !== "admin") {
        throw new ActionError("FORBIDDEN", "Admin access is required.");
    }

    return actor;
}
