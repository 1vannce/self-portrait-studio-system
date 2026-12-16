import type { Role } from "@/components/types/front-desk.types";
import type { Page } from "@/components/types/page.types";

import AccountCard from "./AccountCard";
import SidebarBrand from "./SidebarBrand";
import SidebarNav from "./SidebarNav";

type SidebarProps = {
    activePage: Page;
    role: Role;
    signedIn: string;
    onRoleChange: (role: Role) => void;
    onSignOut: () => void;
};

export default function Sidebar({
    activePage,
    role,
    signedIn,
    onRoleChange,
    onSignOut,
}: SidebarProps) {
    return (
        <aside className="sidebar">
            <SidebarBrand />
            <SidebarNav activePage={activePage} role={role} />
            <AccountCard
                signedIn={signedIn}
                role={role}
                onRoleChange={onRoleChange}
                onSignOut={onSignOut}
            />
        </aside>
    );
}
