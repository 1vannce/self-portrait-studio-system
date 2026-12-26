import type { PaymentReadDTO } from "@/schemas";

/** One line of the Payments screen: a payment and whose it is. */
export type PaymentRow = PaymentReadDTO & {
    code: string;
    customerName: string;
};

export const methodLabels = { cash: "Cash", qrph: "QRPh" };
