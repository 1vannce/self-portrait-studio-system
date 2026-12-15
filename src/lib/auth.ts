import "server-only";

import { getStaffByEmail } from "@/modules/staff/staff.service";
import { emailSchema, type ResponseStaffDTO } from "@/schemas";

import { ActionError } from "./actions";
import { createClient } from "./server";

export async function requireActiveStaff(): Promise<ResponseStaffDTO> {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getClaims();
    const rawEmail = data?.claims?.email;

    if (error || typeof rawEmail !== "string") {
        throw new ActionError(
            "UNAUTHORIZED",
            "You must sign in with an active staff account.",
        );
    }

    const parsedEmail = emailSchema.safeParse(rawEmail);
    if (!parsedEmail.success) {
        throw new ActionError(
            "UNAUTHORIZED",
            "You must sign in with an active staff account.",
        );
    }

    const actor = await getStaffByEmail(parsedEmail.data);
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
