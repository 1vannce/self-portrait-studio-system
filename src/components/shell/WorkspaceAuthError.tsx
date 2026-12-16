import Link from "next/link";

import Icon from "@/components/ui/Icons";

export default function WorkspaceAuthError() {
    return (
        <main className="workspace-auth-fallback">
            <div className="login-card">
                <div className="login-heading">
                    <span className="login-access-pill">
                        <Icon name="lock" />
                        Session unavailable
                    </span>
                    <h2>We couldn&apos;t verify your session</h2>
                    <p>
                        Sign in again or reload the page. If the problem
                        continues, contact Admin or IT Support.
                    </p>
                </div>
                <div className="panel-actions">
                    <Link
                        href="/auth/login"
                        className="button primary full"
                    >
                        Go to sign in
                    </Link>
                    <Link href="/today" className="button secondary full">
                        Try again
                    </Link>
                </div>
            </div>
        </main>
    );
}
