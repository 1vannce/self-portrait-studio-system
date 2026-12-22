import type { ReactNode } from "react";
import { redirect } from "next/navigation";

import FrontDeskShell from "@/components/shell/FrontDeskShell";
import WorkspaceAuthError from "@/components/shell/WorkspaceAuthError";
import { resolveWorkspaceAuth } from "@/lib/workspace-auth";

export const dynamic = "force-dynamic";

export default async function WorkspaceLayout({
    children,
}: {
    children: ReactNode;
}) {
    const auth = await resolveWorkspaceAuth();

    if (auth.status === "unauthenticated") {
        redirect("/auth/login");
    }

    if (auth.status === "error") {
        return <WorkspaceAuthError />;
    }

    return <FrontDeskShell staff={auth.staff}>{children}</FrontDeskShell>;
}
