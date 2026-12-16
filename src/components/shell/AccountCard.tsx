import type { Role } from "@/components/types/front-desk.types";
import { initialsOf } from "@/lib/format";

const roleOptions: Role[] = ["Staff", "Admin"];

type AccountCardProps = {
    signedIn: string;
    role: Role;
    onRoleChange: (role: Role) => void;
    onSignOut: () => void;
};

function roleButtonClass(isSelected: boolean): string {
    if (isSelected) {
        return "selected";
    }

    return "";
}

export default function AccountCard({
    signedIn,
    role,
    onRoleChange,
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
            <div className="role-switch" aria-label="Preview role">
                {roleOptions.map((item) => (
                    <button
                        key={item}
                        type="button"
                        aria-pressed={role === item}
                        className={roleButtonClass(role === item)}
                        onClick={() => onRoleChange(item)}
                    >
                        {item}
                    </button>
                ))}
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
