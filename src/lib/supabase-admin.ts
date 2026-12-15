import { createClient, type AuthError } from "@supabase/supabase-js";

const DISABLED_BAN_DURATION = "876000h";

export class StaffAuthConflictError extends Error {
    constructor() {
        super("A staff account with this email already exists.");
        this.name = "StaffAuthConflictError";
    }
}

function createAdminClient() {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const secretKey = process.env.SUPABASE_SECRET_KEY;

    if (!url || !secretKey) {
        throw new Error(
            "NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY are required for staff account administration.",
        );
    }

    return createClient(url, secretKey, {
        auth: {
            autoRefreshToken: false,
            persistSession: false,
        },
    });
}

function isEmailConflict(error: AuthError): boolean {
    const message = error.message.toLowerCase();
    return (
        error.code === "email_exists" ||
        error.code === "user_already_exists" ||
        message.includes("already been registered") ||
        message.includes("already exists")
    );
}

function authAdminError(error: AuthError, fallbackMessage: string): Error {
    const details = [
        error.message.trim(),
        error.status ? `status ${error.status}` : "",
        error.code ? `code ${error.code}` : "",
    ].filter(Boolean);

    return new Error(
        details.length > 0
            ? `${fallbackMessage} (${details.join("; ")})`
            : fallbackMessage,
    );
}

function authUserResult(
    data: { user: { id: string; email?: string } | null },
    error: AuthError | null,
    fallbackMessage: string,
): { id: string; email: string } {
    if (error) {
        if (isEmailConflict(error)) {
            throw new StaffAuthConflictError();
        }

        throw authAdminError(error, fallbackMessage);
    }

    if (!data.user?.id || !data.user.email) {
        throw new Error(fallbackMessage);
    }

    return { id: data.user.id, email: data.user.email };
}

export async function createStaffAuthUser(input: {
    email: string;
    password: string;
}): Promise<{ id: string; email: string }> {
    const admin = createAdminClient();
    const { data, error } = await admin.auth.admin.createUser({
        email: input.email,
        password: input.password,
        email_confirm: true,
    });

    return authUserResult(
        data,
        error,
        "Unable to create the staff sign-in account.",
    );
}

export async function updateStaffAuthEmail(
    authUserId: string,
    email: string,
): Promise<void> {
    const admin = createAdminClient();
    const { data, error } = await admin.auth.admin.updateUserById(authUserId, {
        email,
        email_confirm: true,
    });

    authUserResult(
        data,
        error,
        "Unable to update the staff sign-in email.",
    );
}

export async function deleteStaffAuthUser(authUserId: string): Promise<void> {
    const admin = createAdminClient();
    const { error } = await admin.auth.admin.deleteUser(authUserId);

    if (error) {
        throw authAdminError(
            error,
            "Unable to remove the staff sign-in account.",
        );
    }
}

export async function setStaffAuthAccess(
    authUserId: string,
    isActive: boolean,
): Promise<void> {
    const admin = createAdminClient();
    const { error } = await admin.auth.admin.updateUserById(authUserId, {
        ban_duration: isActive ? "none" : DISABLED_BAN_DURATION,
    });

    if (error) {
        throw authAdminError(
            error,
            isActive
                ? "Unable to restore the staff sign-in account."
                : "Unable to disable the staff sign-in account.",
        );
    }
}

async function findAuthUserByEmail(email: string) {
    const admin = createAdminClient();
    const normalizedEmail = email.trim().toLowerCase();

    for (let page = 1; page <= 100; page += 1) {
        const { data, error } = await admin.auth.admin.listUsers({
            page,
            perPage: 1000,
        });

        if (error) {
            throw authAdminError(
                error,
                "Unable to look up the staff sign-in account.",
            );
        }

        const found = data.users.find(
            (user) => user.email?.toLowerCase() === normalizedEmail,
        );
        if (found?.email) {
            return { id: found.id, email: found.email };
        }

        if (data.users.length < 1000) {
            break;
        }
    }

    return null;
}

export async function ensureStaffAuthUser(input: {
    email: string;
    password: string;
}): Promise<{ id: string; email: string }> {
    try {
        return await createStaffAuthUser(input);
    } catch (error) {
        if (!(error instanceof StaffAuthConflictError)) {
            throw error;
        }

        const existing = await findAuthUserByEmail(input.email);
        if (!existing) {
            throw new Error(
                "Unable to resolve the existing staff sign-in account.",
            );
        }

        return existing;
    }
}
