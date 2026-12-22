import type { Role } from "@/components/types/front-desk.types";
import { initialsOf } from "@/lib/format";

type AccountCardProps = {
    signedIn: string;
    role: Role;
    onSignOut: () => void;
};

export default function AccountCard({
    signedIn,
    role,
    onSignOut,
}: AccountCardProps) {
    return (
        <div className="account-card">
            <div className="account-line">
                <div className="avatar">{initialsOf(signedIn)}</div>
                <div>
                    <small>Signed in as</small>
                    <strong>{signedIn}</strong>
                    <span>{role}</span>
                </div>
            </div>
            <button
                type="button"
                className="sign-out-button"
                onClick={onSignOut}
            >
                Sign out
            </button>
        </div>
    );
}
