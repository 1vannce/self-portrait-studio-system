"use client";

import styles from "../../portal.module.css";

type InfoItem = {
    title: string;
    text: string;
};

const items: InfoItem[] = [
    {
        title: "10-minute grace period",
        text: "Arriving more than 10 minutes late may forfeit your slot.",
    },
    {
        title: "3 working days' notice",
        text: "Cancel or reschedule at least 3 working days ahead, or future reservations need full payment upfront.",
    },
    {
        title: "Pay after your session",
        text: "Cash, GCash, Maya or GoTyme at the studio. Booking is free.",
    },
];

export default function GoodToKnow() {
    return (
        <section className={styles.goodToKnow}>
            <h2>Good to know</h2>
            {items.map((item) => (
                <div className={styles.infoRow} key={item.title}>
                    <strong>{item.title}</strong>
                    <p>{item.text}</p>
                </div>
            ))}
        </section>
    );
}
