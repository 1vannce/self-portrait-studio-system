/**
 * Routes that may be reached without a staff Supabase session.
 * Keep this list narrow: anything not allowed here is redirected to login.
 */
const PUBLIC_EXACT_PATHS = new Set([
    "/portal",
    "/api/health",
    "/api/integrations/botcake/booking-link",
    "/api/cron/no-shows",
]);
const PUBLIC_PREFIXES = ["/auth/"];

export function isPublicPath(pathname: string): boolean {
    if (PUBLIC_EXACT_PATHS.has(pathname)) {
        return true;
    }

    if (pathname === "/auth") {
        return true;
    }

    return PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}
