"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";

import headingImage from "@/components/media/OH_MEDIA_HEADING_IMAGE.jpg";
import Icon from "@/components/ui/Icons";
import { signInStaffAction } from "@/modules/staff/staff.auth.actions";
import { StaffLoginFieldsDTO } from "@/schemas";

const invalidCredentialsMessage =
    "Invalid email or password. Please try again.";

export default function LoginScreen() {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const router = useRouter();

    async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setError(null);

        const parsed = StaffLoginFieldsDTO.safeParse({ email, password });
        if (!parsed.success) {
            setError(invalidCredentialsMessage);
            return;
        }

        setLoading(true);

        try {
            const result = await signInStaffAction(parsed.data);
            if (!result.success) {
                setError(result.error);
                return;
            }

            router.replace("/today");
            router.refresh();
        } catch {
            setError("Unable to sign in. Please try again.");
        } finally {
            setLoading(false);
        }
    }

    let passwordType = "password";
    let passwordToggleLabel = "Show password";
    let passwordToggleIcon = "eye";
    if (showPassword) {
        passwordType = "text";
        passwordToggleLabel = "Hide password";
        passwordToggleIcon = "eyeOff";
    }

    let submitLabel = "Sign in";
    if (loading) {
        submitLabel = "Signing in…";
    }

    let errorMessage = null;
    if (error) {
        errorMessage = (
            <p className="login-error" role="alert">
                {error}
            </p>
        );
    }

    return (
        <main className="login-page">
            <div className="login-brand-panel">
                <Image
                    src={headingImage}
                    alt="OH MEDIA Self-Portrait Studio"
                    sizes="(max-width: 760px) 100vw, 60vw"
                    className="login-brand-image"
                    preload
                />
            </div>
            <div className="login-form-side">
                <form className="login-form" onSubmit={handleSubmit} noValidate>
                    <h1>Staff sign in</h1>
                    <label className="field" htmlFor="email">
                        Email
                        <input
                            id="email"
                            type="email"
                            autoComplete="email"
                            value={email}
                            onChange={(event) => {
                                setEmail(event.target.value);
                                setError(null);
                            }}
                        />
                    </label>
                    <div className="field">
                        <label htmlFor="password">Password</label>
                        <div className="password-input-wrap">
                            <input
                                id="password"
                                type={passwordType}
                                autoComplete="current-password"
                                value={password}
                                onChange={(event) => {
                                    setPassword(event.target.value);
                                    setError(null);
                                }}
                            />
                            <button
                                type="button"
                                className="password-toggle"
                                onClick={() => setShowPassword(!showPassword)}
                                aria-label={passwordToggleLabel}
                            >
                                <Icon name={passwordToggleIcon} />
                            </button>
                        </div>
                    </div>
                    {errorMessage}
                    <button
                        type="submit"
                        className="button primary full"
                        disabled={loading}
                        aria-busy={loading}
                    >
                        {submitLabel}
                    </button>
                    <p className="field-hint">
                        Forgot your password? Ask an admin for help.
                    </p>
                </form>
            </div>
        </main>
    );
}
