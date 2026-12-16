import "server-only";

import { ActionError } from "@/lib/actions";
import { requireActiveStaff } from "@/lib/auth";

export type WorkspaceAuthResult =
    | { status: "authenticated" }
    | { status: "unauthenticated" }
    | { status: "error" };

export async function resolveWorkspaceAuth(): Promise<WorkspaceAuthResult> {
    try {
        await requireActiveStaff();
        return { status: "authenticated" };
    } catch (error) {
        if (error instanceof ActionError && error.code === "UNAUTHORIZED") {
            return { status: "unauthenticated" };
        }

        return { status: "error" };
    }
}
