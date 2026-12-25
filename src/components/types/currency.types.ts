import type { Reservation } from "@/components/types/reservation.types";

export function toCentavos(value: string | number): number {
    if (typeof value === "number") {
        return Math.round(value * 100);
    }

    const [wholePart, fractionPart = ""] = value.trim().split(".");
    let fraction = fractionPart.slice(0, 2);

    if (fraction.length === 1) {
        fraction = `${fraction}0`;
    }

    if (fraction.length === 0) {
        return Number(wholePart) * 100;
    }

    return Number(wholePart) * 100 + Number(fraction);
}

export function peso(centavos: number): string {
    const absolute = Math.abs(centavos);
    const whole = Math.floor(absolute / 100).toLocaleString("en-PH");
    const fraction = String(absolute % 100).padStart(2, "0");
    let sign = "";

    if (centavos < 0) {
        sign = "-";
    }

    return `${sign}₱${whole}.${fraction}`;
}

export function totalCentavosOf(r: Reservation): number {
    let total = toCentavos(r.packagePrice) + toCentavos(r.overtimeCharge);

    for (const item of r.addOns) {
        total += toCentavos(item.unitPrice) * item.quantity;
    }

    return total;
}

/** The payments that count: every payment except the reversed ones. */
export function countedPaymentsOf(r: Reservation): Reservation["payments"] {
    return r.payments.filter((payment) => !payment.reversal);
}

export function paidCentavosOf(r: Reservation): number {
    let paid = 0;

    for (const payment of countedPaymentsOf(r)) {
        paid += toCentavos(payment.amount);
    }

    return paid;
}
