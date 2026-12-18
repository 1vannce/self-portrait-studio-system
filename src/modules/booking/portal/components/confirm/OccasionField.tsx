"use client";

import { ChevronDown } from "lucide-react";

import styles from "../../portal.module.css";

const occasions = [
    "Just for fun",
    "Birthday",
    "Anniversary",
    "Graduation",
    "Family or barkada",
    "Pets",
    "Other",
];

type OccasionFieldProps = {
    value: string;
    onChange: (value: string) => void;
};

export default function OccasionField({
    value,
    onChange,
}: OccasionFieldProps) {
    return (
        <section className={styles.formSection}>
            <label className={styles.fieldLabel} htmlFor="occasion">
                What’s the occasion? <span>Optional</span>
            </label>
            <div className={styles.selectWrap}>
                <select
                    id="occasion"
                    value={value}
                    onChange={(event) => onChange(event.target.value)}
                >
                    <option value="">Choose an occasion</option>
                    {occasions.map((occasion) => (
                        <option key={occasion}>{occasion}</option>
                    ))}
                </select>
                <ChevronDown size={18} />
            </div>
        </section>
    );
}
