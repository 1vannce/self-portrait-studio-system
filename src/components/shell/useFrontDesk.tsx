"use client";

import {
    createContext,
    useContext,
    useEffect,
    useState,
    type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";

import type {
    BookingMode,
    Role,
    SignedInStaff,
} from "@/components/types/front-desk.types";
import { signOutStaffAction } from "@/modules/staff/staff.auth.actions";
import type { ReservationReadDTO } from "@/schemas";

import { canViewPage, getPageFromPathname, TODAY_PATH } from "./navigation";

const roleNames: Record<SignedInStaff["role"], Role> = {
    staff: "Staff",
    admin: "Admin",
};

/** What every workspace screen shares. Each screen loads its own records. */
function useFrontDeskState(member: SignedInStaff) {
    const router = useRouter();
    const page = getPageFromPathname(usePathname());
    const role = roleNames[member.role];
    const [bookingMode, setBookingMode] = useState<BookingMode | null>(null);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [version, setVersion] = useState(0);
    const [toast, setToast] = useState<string | null>(null);

    useEffect(() => {
        if (!canViewPage(page, role)) {
            router.replace(TODAY_PATH);
        }
    }, [page, role, router]);

    async function signOut() {
        setToast(null);

        try {
            const result = await signOutStaffAction();
            if (!result.success) {
                setToast(result.error);
                return;
            }
        } catch {
            setToast("Unable to sign out. Please try again.");
            return;
        }

        router.replace("/auth/login");
        router.refresh();
    }

    /** Shows a reservation just created in the dialog and reloads the lists. */
    function finishBooking(reservation: ReservationReadDTO) {
        setBookingMode(null);
        setSelectedId(reservation.id);
        setVersion((value) => value + 1);
        setToast(`${reservation.customerName} added, ${reservation.code}`);
    }

    return {
        page,
        role,
        signedIn: member.fullName,
        staffId: member.id,
        /** Changes when a reservation is added, so lists know to load again. */
        version,
        selectedId,
        select: setSelectedId,
        bookingMode,
        openBooking: setBookingMode,
        closeBooking: () => setBookingMode(null),
        finishBooking,
        toast,
        notify: setToast,
        dismissToast: () => setToast(null),
        signOut,
    };
}

export type FrontDeskState = ReturnType<typeof useFrontDeskState>;

const FrontDeskContext = createContext<FrontDeskState | null>(null);

type FrontDeskProviderProps = {
    staff: SignedInStaff;
    children: ReactNode;
};

export function FrontDeskProvider({ staff, children }: FrontDeskProviderProps) {
    const state = useFrontDeskState(staff);

    return (
        <FrontDeskContext.Provider value={state}>
            {children}
        </FrontDeskContext.Provider>
    );
}

export function useFrontDesk(): FrontDeskState {
    const state = useContext(FrontDeskContext);

    if (!state) {
        throw new Error(
            "useFrontDesk must be used within a FrontDeskProvider.",
        );
    }

    return state;
}
