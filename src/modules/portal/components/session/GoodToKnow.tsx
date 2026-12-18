"use client";

import { CalendarDays, Clock, Wallet } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import styles from "../../portal.module.css";

type InfoItem = {
    icon: LucideIcon;
    title: string;
    text: string;
};

const items: InfoItem[] = [
    {
        icon: Clock,
        title: "10-minute grace period",
        text: "Arriving more than 10 minutes late may forfeit your slot.",
    },
    {
        icon: CalendarDays,
        title: "3 working days' notice",
        text: "Cancel or reschedule at least 3 working days ahead, or future reservations need full payment upfront.",
    },
    {
        icon: Wallet,
        title: "Pay after your session",
        text: "Cash, GCash, Maya or GoTyme at the studio. Booking is free.",
    },
];

export default function GoodToKnow() {
    return (
        <section className={styles.goodToKnow}>
            <h2>Good to know</h2>
            {items.map((item) => {
                const Icon = item.icon;
                return (
                    <div className={styles.infoRow} key={item.title}>
                        <span>
                            <Icon size={18} />
                        </span>
                        <div>
                            <strong>{item.title}</strong>
                            <p>{item.text}</p>
                        </div>
                    </div>
                );
            })}
        </section>
    );
}
