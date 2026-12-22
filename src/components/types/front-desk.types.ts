import type { Page } from "@/components/types/page.types";
import type { Reservation } from "@/components/types/reservation.types";
import type { ResponseAddonDTO } from "@/schemas/addons";
import type { ResponsePackageDTO } from "@/schemas/packages";
import type { ResponseStaffDTO } from "@/schemas/staff";

export type Role = "Staff" | "Admin";
/** The staff member using the workspace, read from their session on the server. */
export type SignedInStaff = Pick<ResponseStaffDTO, "id" | "fullName" | "role">;
export type BookingMode = "walkin" | "reservation";

export type NavItem = {
    page: Page;
    href: string;
    icon: string;
};

export type ReservationFilter = "All" | ReservationStatus;
export type ReservationStatus = Reservation["status"];

export type PackageRecord = ResponsePackageDTO;
export type AddonRecord = ResponseAddonDTO;
export type StaffRecord = ResponseStaffDTO;
