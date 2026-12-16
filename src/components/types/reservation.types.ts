import type { ResponseReservationAddonDTO } from "@/schemas/reservation-addons";
import type { ResponsePaymentDTO } from "@/schemas/payments";
import type { ResponseReservationDTO } from "@/schemas/reservations";

export type Reservation = ResponseReservationDTO & {
    addOns: ResponseReservationAddonDTO[];
    payments: ResponsePaymentDTO[];
};
