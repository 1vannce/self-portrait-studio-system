import { pgEnum } from "drizzle-orm/pg-core";

// Allowed values from docs/STUDIO-BOOKING-SYSTEM-ERD.md.

export const reservationStatus = pgEnum("reservation_status", [
    "confirmed",
    "checked_in",
    "in_session",
    "completed",
    "cancelled",
    "no_show",
]);

export const paymentMethod = pgEnum("payment_method", ["cash", "qrph"]);

export const staffRole = pgEnum("staff_role", ["staff", "admin"]);

export const auditAction = pgEnum("audit_action", [
    "create",
    "update",
    "deactivate",
    "login",
    "logout",
    "login_failed",
]);
