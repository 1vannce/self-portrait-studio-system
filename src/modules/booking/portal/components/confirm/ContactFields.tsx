"use client";

import { isValidEmail } from "../../portal.pricing";
import { cx } from "../../portal.utils";
import styles from "../../portal.module.css";

type ContactFieldsProps = {
    name: string;
    email: string;
    emailTouched: boolean;
    onNameChange: (name: string) => void;
    onEmailChange: (email: string) => void;
    onEmailBlur: () => void;
};

export default function ContactFields({
    name,
    email,
    emailTouched,
    onNameChange,
    onEmailChange,
    onEmailBlur,
}: ContactFieldsProps) {
    const emailValid = isValidEmail(email);
    const showEmailError = emailTouched && !emailValid;
    const emailHelpClass = cx(
        styles.fieldHelp,
        showEmailError && styles.fieldError,
    );

    return (
        <section className={styles.formSection}>
            <label className={styles.fieldLabel} htmlFor="name">
                Full name <span>Required</span>
            </label>
            <input
                id="name"
                className={styles.textInput}
                value={name}
                onChange={(event) => onNameChange(event.target.value)}
            />
            <p className={styles.fieldHelp}>
                Prefilled from your Messenger profile.
            </p>

            <label
                className={cx(styles.fieldLabel, styles.emailLabel)}
                htmlFor="email"
            >
                Email address <span>Required</span>
            </label>
            <input
                id="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                required
                className={cx(styles.textInput, showEmailError && styles.invalid)}
                placeholder="ana.reyes@email.com"
                value={email}
                onChange={(event) => onEmailChange(event.target.value)}
                onBlur={onEmailBlur}
                aria-invalid={showEmailError}
                aria-describedby="email-help"
            />
            <p id="email-help" className={emailHelpClass}>
                {getEmailHelp(email, showEmailError)}
            </p>
        </section>
    );
}

function getEmailHelp(email: string, showEmailError: boolean): string {
    if (showEmailError) {
        if (email.trim()) {
            return "Enter a valid email address, like name@email.com.";
        }

        return "Email address is required.";
    }

    return "We'll email your booking details and any edited photos here.";
}
