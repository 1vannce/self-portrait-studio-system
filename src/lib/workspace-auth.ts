import "server-only";

import { ActionError } from "@/lib/actions";
import { requireActiveStaff } from "@/lib/auth";
import type { SignedInStaff } from "@/components/types/front-desk.types";

export type WorkspaceAuthResult =
    | { status: "authenticated"; staff: SignedInStaff }
    | { status: "unauthenticated" }
    | { status: "error" };

export async function resolveWorkspaceAuth(): Promise<WorkspaceAuthResult> {
    try {
        const { id, fullName, role } = await requireActiveStaff();
        return { status: "authenticated", staff: { id, fullName, role } };
    } catch (error) {
        if (error instanceof ActionError && error.code === "UNAUTHORIZED") {
            return { status: "unauthenticated" };
        }

        return { status: "error" };
    }
}
