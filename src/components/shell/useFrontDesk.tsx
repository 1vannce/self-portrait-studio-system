"use client";

import {
    createContext,
    useContext,
    useEffect,
    useState,
    type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";

import type { Panel } from "@/components/types/panel.types";
import { peso, toCentavos } from "@/components/types/currency.types";
import type {
    ActivityAction,
    ActivityEntry,
    AddonRecord,
    BookingInput,
    BookingMode,
    FrontDeskReservation,
    PackageRecord,
    PaymentInput,
    ReservationFilter,
    Role,
    StaffRecord,
    ToastState,
} from "@/components/types/front-desk.types";
import { formatTime, isSameStudioDay } from "@/lib/format";
import { signOutStaffAction } from "@/modules/staff/staff.auth.actions";

import { canViewPage, getPageFromPathname, TODAY_PATH } from "./navigation";

let sequence = 100;

function createId(prefix: string): string {
    sequence += 1;
    return `${prefix}-${sequence}`;
}

function createDraftReservation(
    activePackages: PackageRecord[],
): FrontDeskReservation | null {
    const packageForBooking = activePackages[0];

    if (!packageForBooking) {
        return null;
    }

    const scheduledAt = new Date();
    scheduledAt.setMinutes(0, 0, 0);
    scheduledAt.setHours(scheduledAt.getHours() + 3);
    const now = new Date();

    return {
        id: createId("draft"),
        code: createId("DRAFT"),
        customerId: "00000000-0000-4000-8000-000000000000",
        customerName: "",
        packageId: packageForBooking.id,
        packageName: packageForBooking.name,
        scheduledAt,
        pax: packageForBooking.includedPax ?? 2,
        pets: 0,
        occasion: null,
        backdrop: "brown",
        status: "confirmed",
        packagePrice: packageForBooking.price ?? "0.00",
        sessionMin: packageForBooking.sessionMin ?? 30,
        overtimeIntervalMin: packageForBooking.overtimeIntervalMin,
        overtimeRate: packageForBooking.overtimeRate,
        startedAt: null,
        endedAt: null,
        overtimeCharge: "0.00",
        createdAt: now,
        updatedAt: now,
        addOns: [],
        payments: [],
    };
}

function currentTimestamp(): Date {
    return new Date();
}

function useFrontDeskState() {
    const router = useRouter();
    const pathname = usePathname();
    const page = getPageFromPathname(pathname);
    const [isLoading, setIsLoading] = useState(true);
    const [now] = useState(() => new Date());
    const [role, setRoleState] = useState<Role>("Admin");
    const [reservations, setReservations] = useState<FrontDeskReservation[]>([]);
    const [packages, setPackages] = useState<PackageRecord[]>([]);
    const [addons, setAddons] = useState<AddonRecord[]>([]);
    const [staff, setStaff] = useState<StaffRecord[]>([]);
    const [activities, setActivities] = useState<ActivityEntry[]>([]);
    const [selectedCode, setSelectedCode] = useState<string | null>(null);
    const [panel, setPanel] = useState<Panel>("details");
    const [bookingMode, setBookingMode] = useState<BookingMode>("reservation");
    const [reservationFilter, setReservationFilter] =
        useState<ReservationFilter>("All");
    const [draft, setDraft] = useState<FrontDeskReservation | null>(null);
    const [toast, setToast] = useState<ToastState | null>(null);

    const signedIn = "Studio Staff";
    const today = reservations.filter((reservation) =>
        isSameStudioDay(reservation.scheduledAt, now),
    );

    // Simulates the initial data load until the shell is wired to server data.
    useEffect(() => {
        const timer = window.setTimeout(() => {
            setIsLoading(false);
        }, 600);

        return () => window.clearTimeout(timer);
    }, []);

    useEffect(() => {
        if (isLoading) {
            return;
        }

        if (!canViewPage(page, role)) {
            router.replace(TODAY_PATH);
        }
    }, [isLoading, page, role, router]);

    const activePackages = packages.filter((item) => {
        if (!item.isActive) {
            return false;
        }

        if (item.name === "Custom Package") {
            return false;
        }

        return true;
    });

    let selected: FrontDeskReservation | null = null;

    if (draft) {
        selected = draft;
    } else {
        const match = reservations.find(
            (reservation) => reservation.code === selectedCode,
        );

        if (match) {
            selected = match;
        } else if (today.length > 0) {
            selected = today[0];
        } else if (reservations.length > 0) {
            selected = reservations[0];
        }
    }

    function notify(message: string, undo?: () => void) {
        setToast({ message, undo });
    }

    function dismissToast() {
        setToast(null);
    }

    function undoToast() {
        if (toast?.undo) {
            toast.undo();
        }

        setToast(null);
    }

    function log(action: ActivityAction, target: string, change: string) {
        setActivities((items) => [
            {
                id: createId("activity"),
                actor: signedIn,
                action,
                target,
                change,
                createdAt: currentTimestamp(),
            },
            ...items,
        ]);
    }

    function switchRole(nextRole: Role) {
        setRoleState(nextRole);

        if (!canViewPage(page, nextRole)) {
            router.replace(TODAY_PATH);
            setDraft(null);
            setPanel("details");
        }

        notify(`Preview role switched to ${nextRole}`);
    }

    async function signOut() {
        setToast(null);

        try {
            const result = await signOutStaffAction();
            if (!result.success) {
                notify(result.error);
                return;
            }
        } catch {
            notify("Unable to sign out. Please try again.");
            return;
        }

        router.replace("/auth/login");
        router.refresh();
    }

    function openReservation(reservation: FrontDeskReservation) {
        setDraft(null);
        setSelectedCode(reservation.code);
        setPanel("details");
    }

    function openBooking(mode: BookingMode) {
        const draftReservation = createDraftReservation(activePackages);

        if (!draftReservation) {
            notify("No active packages are available for booking.");
            return;
        }

        setBookingMode(mode);
        setDraft(draftReservation);
        setSelectedCode(draftReservation.code);
        setPanel("booking");

        if (page !== "Today") {
            router.push(TODAY_PATH);
        }
    }

    function closeDraft() {
        setDraft(null);
        setSelectedCode(null);
        setPanel("details");
    }

    function changeReservation(updated: FrontDeskReservation) {
        if (draft && updated.id === draft.id) {
            setDraft(updated);
            return;
        }

        const previous = reservations.find((item) => item.id === updated.id);
        setReservations((items) =>
            items.map((item) => {
                if (item.id !== updated.id) {
                    return item;
                }

                return { ...updated, updatedAt: currentTimestamp() };
            }),
        );

        if (previous && previous.status !== updated.status) {
            log(
                "update",
                updated.code,
                `status: ${previous.status} → ${updated.status}`,
            );
        }
    }

    function bookReservation(input: BookingInput) {
        const selectedPackage = packages.find(
            (item) => item.id === input.packageId,
        );

        if (!selectedPackage) {
            notify("Select an active package before booking.");
            return;
        }

        const newReservation: FrontDeskReservation = {
            id: createId("reservation"),
            code: `RES-${String(reservations.length + 1).padStart(4, "0")}`,
            customerId: "00000000-0000-4000-8000-000000000000",
            customerName: input.customerName,
            packageId: selectedPackage.id,
            packageName: selectedPackage.name,
            scheduledAt: input.scheduledAt,
            pax: input.pax,
            pets: input.pets,
            occasion: input.occasion,
            backdrop: input.backdrop,
            status: "confirmed",
            packagePrice: selectedPackage.price ?? "0.00",
            sessionMin: selectedPackage.sessionMin ?? 30,
            overtimeIntervalMin: selectedPackage.overtimeIntervalMin,
            overtimeRate: selectedPackage.overtimeRate,
            startedAt: null,
            endedAt: null,
            overtimeCharge: "0.00",
            createdAt: currentTimestamp(),
            updatedAt: currentTimestamp(),
            addOns: [],
            payments: [],
        };

        setReservations((items) => [...items, newReservation]);
        setDraft(null);
        setSelectedCode(newReservation.code);
        setPanel("details");

        let bookingLabel = "reservation";
        if (input.mode === "walkin") {
            bookingLabel = "walk-in";
        }

        log(
            "create",
            newReservation.code,
            `${bookingLabel} created for ${newReservation.customerName}`,
        );
        notify(
            `${newReservation.customerName} added for ${formatTime(newReservation.scheduledAt)}`,
            () => {
                setReservations((items) =>
                    items.filter(
                        (item) => item.code !== newReservation.code,
                    ),
                );
                setSelectedCode(null);
                notify("Reservation removed");
            },
        );
    }

    function recordPayment(payment: PaymentInput) {
        if (!selected) {
            return;
        }

        const before = reservations.find((item) => item.id === selected.id);
        if (!before) {
            return;
        }

        const matchingStaff = staff.find((item) => item.fullName === signedIn);
        let staffId = "00000000-0000-4000-8000-000000000000";

        if (matchingStaff) {
            staffId = matchingStaff.id;
        }

        const now = currentTimestamp();
        const paymentRecord = {
            id: createId("payment"),
            reservationId: before.id,
            staffId,
            method: payment.method,
            amount: payment.amount,
            referenceNo: payment.referenceNo,
            paidAt: now,
            createdAt: now,
            updatedAt: now,
        };

        setReservations((items) =>
            items.map((item) => {
                if (item.id !== before.id) {
                    return item;
                }

                return {
                    ...item,
                    payments: [...item.payments, paymentRecord],
                    updatedAt: now,
                };
            }),
        );

        let referenceSuffix = "";
        if (payment.referenceNo) {
            referenceSuffix = ` (${payment.referenceNo})`;
        }

        log(
            "create",
            before.code,
            `payment: ${payment.method} ${peso(toCentavos(payment.amount))}${referenceSuffix}`,
        );
        setPanel("bill");
        notify(
            `${peso(toCentavos(payment.amount))} ${payment.method} payment recorded`,
            () => {
                setReservations((items) =>
                    items.map((item) => {
                        if (item.id !== before.id) {
                            return item;
                        }

                        return before;
                    }),
                );
                notify("Payment undone");
            },
        );
    }

    function togglePackage(packageId: string) {
        const item = packages.find((entry) => entry.id === packageId);
        if (!item) {
            return;
        }

        const nextActive = !item.isActive;
        setPackages((items) =>
            items.map((entry) => {
                if (entry.id !== packageId) {
                    return entry;
                }

                return { ...entry, isActive: nextActive };
            }),
        );

        let action: ActivityAction = "update";
        let stateLabel = "reactivated";
        if (item.isActive) {
            action = "deactivate";
            stateLabel = "deactivated";
        }

        log(
            action,
            "—",
            `${item.name}: is_active: ${item.isActive} → ${nextActive}`,
        );
        notify(`${item.name} ${stateLabel}`);
    }

    function toggleAddon(addonId: string) {
        const item = addons.find((entry) => entry.id === addonId);
        if (!item) {
            return;
        }

        const nextActive = !item.isActive;
        setAddons((items) =>
            items.map((entry) => {
                if (entry.id !== addonId) {
                    return entry;
                }

                return { ...entry, isActive: nextActive };
            }),
        );

        let action: ActivityAction = "update";
        let stateLabel = "reactivated";
        if (item.isActive) {
            action = "deactivate";
            stateLabel = "deactivated";
        }

        log(
            action,
            "—",
            `${item.name}: is_active: ${item.isActive} → ${nextActive}`,
        );
        notify(`${item.name} ${stateLabel}`);
    }

    function toggleStaff(staffId: string) {
        const member = staff.find((entry) => entry.id === staffId);
        if (!member) {
            return;
        }

        const nextActive = !member.isActive;
        setStaff((items) =>
            items.map((entry) => {
                if (entry.id !== staffId) {
                    return entry;
                }

                return { ...entry, isActive: nextActive };
            }),
        );

        let action: ActivityAction = "update";
        let stateLabel = "reactivated";
        if (member.isActive) {
            action = "deactivate";
            stateLabel = "deactivated";
        }

        log(
            action,
            "—",
            `${member.fullName}: is_active: ${member.isActive} → ${nextActive}`,
        );
        notify(`${member.fullName} ${stateLabel}`);
    }

    function flowToReservation(
        reservation: FrontDeskReservation,
        nextPanel: Panel,
    ) {
        setDraft(null);
        setSelectedCode(reservation.code);
        setPanel(nextPanel);
        router.push(TODAY_PATH);
    }

    function openPayment(reservation: FrontDeskReservation) {
        setDraft(null);
        setSelectedCode(reservation.code);
        router.push(TODAY_PATH);
        setPanel("payment");
    }

    return {
        isLoading,
        now,
        page,
        role,
        signedIn,
        reservations,
        today,
        packages,
        addons,
        activePackages,
        staff,
        activities,
        selected,
        selectedCode,
        panel,
        bookingMode,
        reservationFilter,
        toast,
        switchRole,
        signOut,
        openReservation,
        openBooking,
        closeDraft,
        changeReservation,
        bookReservation,
        recordPayment,
        togglePackage,
        toggleAddon,
        toggleStaff,
        flowToReservation,
        openPayment,
        setPanel,
        setReservationFilter,
        notify,
        dismissToast,
        undoToast,
    };
}

export type FrontDeskState = ReturnType<typeof useFrontDeskState>;

const FrontDeskContext = createContext<FrontDeskState | null>(null);

export function FrontDeskProvider({ children }: { children: ReactNode }) {
    const state = useFrontDeskState();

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
