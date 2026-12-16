"use server";

import { headers } from "next/headers";

import { failure, type ActionResult } from "@/lib/actions";
import { createClient } from "@/lib/server";
import { insertAuditLogRepo } from "@/modules/audit-log/audit-log.repository";
import {
    StaffLoginFieldsDTO,
    type ResponseStaffDTO,
    type StaffLoginFieldsDTO as StaffLoginInput,
} from "@/schemas";

import { getStaffByAuthUserId, getStaffByEmail } from "./staff.service";

const invalidCredentialsMessage = "Invalid email or password.";

async function getRequestIpAddress(): Promise<string | null> {
    const requestHeaders = await headers();
    const forwarded = requestHeaders.get("x-forwarded-for");
    const candidate =
        forwarded?.split(",")[0]?.trim() ??
        requestHeaders.get("x-real-ip")?.trim();

    if (!candidate || candidate.length > 45) {
        return null;
    }

    return candidate;
}

async function findStaffByEmail(
    email: string,
): Promise<ResponseStaffDTO | null> {
    try {
        return await getStaffByEmail(email);
    } catch {
        return null;
    }
}

async function findStaffByAuthUserId(
    authUserId: string,
): Promise<ResponseStaffDTO | null> {
    try {
        return await getStaffByAuthUserId(authUserId);
    } catch {
        return null;
    }
}

async function recordLoginAudit(
    action: "login" | "login_failed",
    staffMember: ResponseStaffDTO | null,
): Promise<void> {
    try {
        await insertAuditLogRepo({
            staffId: staffMember?.id ?? null,
            action,
            tableName: "staff",
            recordId: staffMember?.id ?? null,
            oldValues: null,
            newValues: null,
            ipAddress: await getRequestIpAddress(),
        });
    } catch {
        console.error("Unable to write the staff login audit log.");
    }
}

export async function signInStaffAction(
    input: StaffLoginInput,
): Promise<ActionResult<ResponseStaffDTO>> {
    const parsed = StaffLoginFieldsDTO.safeParse(input);
    if (!parsed.success) {
        return failure("UNAUTHORIZED", invalidCredentialsMessage);
    }

    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword(parsed.data);

    if (error || !data.user) {
        const staffMember = await findStaffByEmail(parsed.data.email);
        await recordLoginAudit("login_failed", staffMember);
        return failure("UNAUTHORIZED", invalidCredentialsMessage);
    }

    const staffMember = await findStaffByAuthUserId(data.user.id);
    if (!staffMember || !staffMember.isActive) {
        await supabase.auth.signOut();
        await recordLoginAudit("login_failed", staffMember);
        return failure("UNAUTHORIZED", invalidCredentialsMessage);
    }

    await recordLoginAudit("login", staffMember);

    return { success: true, data: staffMember };
}

export async function signOutStaffAction(): Promise<ActionResult<null>> {
    const supabase = await createClient();
    const { error } = await supabase.auth.signOut();

    if (error) {
        const localResult = await supabase.auth.signOut({ scope: "local" });
        if (localResult.error) {
            return failure("UNKNOWN", "Unable to sign out. Please try again.");
        }
    }

    return { success: true, data: null };
}
