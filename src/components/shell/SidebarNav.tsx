import Link from "next/link";

import type { NavItem, Role } from "@/components/types/front-desk.types";
import type { Page } from "@/components/types/page.types";
import Icon from "@/components/ui/Icons";

import { adminNavItems, workspaceNavItems } from "./navigation";

type SidebarNavProps = {
    activePage: Page;
    role: Role;
};

function navButtonClass(isActive: boolean): string {
    if (isActive) {
        return "nav-button active";
    }

    return "nav-button";
}

function currentPageValue(isActive: boolean): "page" | undefined {
    if (isActive) {
        return "page";
    }

    return undefined;
}

function NavLink({
    item,
    isActive,
}: {
    item: NavItem;
    isActive: boolean;
}) {
    return (
        <Link
            href={item.href}
            className={navButtonClass(isActive)}
            aria-current={currentPageValue(isActive)}
        >
            <Icon name={item.icon} />
            <span>{item.page}</span>
        </Link>
    );
}

export default function SidebarNav({ activePage, role }: SidebarNavProps) {
    let adminSection = null;

    if (role === "Admin") {
        adminSection = (
            <>
                <p className="nav-label admin-label">ADMIN</p>
                {adminNavItems.map((item) => (
                    <NavLink
                        key={item.page}
                        item={item}
                        isActive={activePage === item.page}
                    />
                ))}
            </>
        );
    }

    return (
        <nav aria-label="Main navigation">
            <p className="nav-label">WORKSPACE</p>
            {workspaceNavItems.map((item) => (
                <NavLink
                    key={item.page}
                    item={item}
                    isActive={activePage === item.page}
                />
            ))}
            {adminSection}
        </nav>
    );
}
