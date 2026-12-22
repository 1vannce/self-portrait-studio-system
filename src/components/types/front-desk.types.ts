import type { Page } from "@/components/types/page.types";
import type { Panel } from "@/components/types/panel.types";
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

export type ToastState = {
    message: string;
    undo?: () => void;
};

export type PaymentInput = {
    method: "cash" | "qrph";
    amount: string;
    referenceNo: string | null;
};

export type BookingInput = {
    mode: BookingMode;
    customerName: string;
    packageId: string;
    scheduledAt: Date;
    pax: number;
    pets: number;
    occasion: string | null;
    backdrop: string;
};

export type ReservationFilter = "All" | ReservationStatus;
export type ReservationStatus = Reservation["status"];

export type ReservationAddon = Reservation["addOns"][number] & {
    name: string;
};

export type FrontDeskReservation = Omit<Reservation, "addOns"> & {
    customerName: string;
    packageName: string;
    addOns: ReservationAddon[];
};

export type PackageRecord = ResponsePackageDTO;
export type AddonRecord = ResponseAddonDTO;
export type StaffRecord = ResponseStaffDTO;

export type ActivityAction =
    | "create"
    | "update"
    | "deactivate"
    | "login";

export type ActivityEntry = {
    id: string;
    actor: string;
    action: ActivityAction;
    target: string;
    change: string;
    createdAt: Date;
};

export type SidePanelState = Panel;
