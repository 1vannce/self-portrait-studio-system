import { redirect } from "next/navigation";

import WorkspaceAuthError from "@/components/shell/WorkspaceAuthError";
import { resolveWorkspaceAuth } from "@/lib/workspace-auth";

export const dynamic = "force-dynamic";

export default async function Home() {
    const auth = await resolveWorkspaceAuth();

    if (auth.status === "unauthenticated") {
        redirect("/auth/login");
    }

    if (auth.status === "error") {
        return <WorkspaceAuthError />;
    }

    redirect("/today");
}
