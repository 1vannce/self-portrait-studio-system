import Link from "next/link";

import type { NavItem, Role } from "@/components/types/front-desk.types";
import type { Page } from "@/components/types/page.types";
import BrandLogo from "@/components/ui/BrandLogo";

import { adminNavItems, workspaceNavItems } from "./navigation";

type WorkspaceBarProps = {
    activePage: Page;
    role: Role;
    signedIn: string;
    onSignOut: () => void;
};

/** The teal bar on every workspace page: brand, pages, and who is signed in. */
export default function WorkspaceBar({
    activePage,
    role,
    signedIn,
    onSignOut,
}: WorkspaceBarProps) {
    let adminLinks = null;
    if (role === "Admin") {
        adminLinks = <NavGroup items={adminNavItems} activePage={activePage} />;
    }

    return (
        <header className="workspace-bar">
            <div className="workspace-brand">
                <BrandLogo />
                <strong>OH MEDIA</strong>
            </div>
            <nav aria-label="Main navigation">
                <NavGroup items={workspaceNavItems} activePage={activePage} />
                {adminLinks}
            </nav>
            <div className="workspace-account">
                <span>
                    <strong>{signedIn}</strong>
                    <small>{role}</small>
                </span>
                <button type="button" onClick={onSignOut}>
                    Sign out
                </button>
            </div>
        </header>
    );
}

function NavGroup({
    items,
    activePage,
}: {
    items: NavItem[];
    activePage: Page;
}) {
    return (
        <ul>
            {items.map((item) => {
                let current: "page" | undefined;
                if (item.page === activePage) {
                    current = "page";
                }
                return (
                    <li key={item.page}>
                        <Link href={item.href} aria-current={current}>
                            {item.page}
                        </Link>
                    </li>
                );
            })}
        </ul>
    );
}
