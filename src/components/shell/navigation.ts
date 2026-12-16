import type { Page } from "@/components/types/page.types";
import type { NavItem, Role } from "@/components/types/front-desk.types";

export const TODAY_PATH = "/today";

export const workspaceNavItems: NavItem[] = [
    { page: "Today", href: TODAY_PATH, icon: "today" },
    { page: "Reservations", href: "/reservations", icon: "reservations" },
    { page: "Payments", href: "/payments", icon: "payments" },
];

export const adminNavItems: NavItem[] = [
    { page: "Packages and add-ons", href: "/packages", icon: "packages" },
    { page: "Staff accounts", href: "/staff", icon: "staff" },
    { page: "Audit log", href: "/audit-log", icon: "log" },
];

const allNavItems: NavItem[] = [...workspaceNavItems, ...adminNavItems];

export function isAdminPage(page: Page): boolean {
    return adminNavItems.some((item) => item.page === page);
}

export function getPageOverline(page: Page, role: Role): string {
    if (page === "Today") {
        return "FRONT DESK";
    }

    if (role === "Admin" && isAdminPage(page)) {
        return "ADMIN";
    }

    return "WORKSPACE";
}

export function canViewPage(page: Page, role: Role): boolean {
    if (isAdminPage(page) && role !== "Admin") {
        return false;
    }

    return true;
}

export function getPageHref(page: Page): string {
    const item = allNavItems.find((entry) => entry.page === page);
    if (item) {
        return item.href;
    }

    return TODAY_PATH;
}

function normalizePathname(pathname: string): string {
    if (pathname.length > 1 && pathname.endsWith("/")) {
        return pathname.slice(0, -1);
    }

    return pathname;
}

export function getPageFromPathname(pathname: string): Page {
    const normalized = normalizePathname(pathname);
    const item = allNavItems.find((entry) => entry.href === normalized);
    if (item) {
        return item.page;
    }

    return "Today";
}
