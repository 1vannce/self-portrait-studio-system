"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { StaffLoginFieldsDTO } from "@/schemas";
import { signInStaffAction } from "@/modules/staff/staff.auth.actions";

import headingImage from "@/components/media/OH_MEDIA_HEADING_IMAGE.jpg";
import BrandLogo from "@/components/ui/BrandLogo";
import Icon from "@/components/ui/Icons";

const invalidCredentialsMessage =
    "Invalid email or password. Please try again.";

function passwordInputType(isVisible: boolean): "text" | "password" {
    if (isVisible) {
        return "text";
    }

    return "password";
}

function passwordToggleLabel(isVisible: boolean): string {
    if (isVisible) {
        return "Hide password";
    }

    return "Show password";
}

function passwordToggleIcon(isVisible: boolean): string {
    if (isVisible) {
        return "eyeOff";
    }

    return "eye";
}

export default function LoginScreen() {
    const [view, setView] = useState<"signin" | "forgot" | "sent">("signin");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [remember, setRemember] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const router = useRouter();

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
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

    function submitForgot(event: React.FormEvent) {
        event.preventDefault();
        if (!email || !email.includes("@")) {
            setError("Enter a valid staff email address.");
            return;
        }
        setError("");
        setView("sent");
    }

    let signInButtonContent;
    if (loading) {
        signInButtonContent = (
            <>
                <i className="spinner" />
                Signing in…
            </>
        );
    } else {
        signInButtonContent = (
            <>
                <span>Sign in</span>
                <Icon name="arrowRight" />
            </>
        );
    }

    let errorMessage = null;
    if (error) {
        errorMessage = (
            <p className="login-error" role="alert">
                {error}
            </p>
        );
    }

    let cardContent;

    if (view === "signin") {
        cardContent = (
            <>
                <div className="login-heading">
                    <span className="login-access-pill">
                        <Icon name="lock" />
                        Staff access
                    </span>
                    <h2>Sign in</h2>
                    <p>Use your OH MEDIA account to continue.</p>
                </div>
                <form onSubmit={handleSubmit} noValidate>
                    <label className="login-field" htmlFor="email">
                        <span>Email</span>
                        <div className="login-input-wrap">
                            <Icon name="mail" />
                            <input
                                id="email"
                                type="email"
                                autoComplete="email"
                                value={email}
                                onChange={(event) => {
                                    setEmail(event.target.value);
                                    setError("");
                                }}
                                placeholder="name@ohmediastudio.ph"
                            />
                        </div>
                    </label>
                    <label className="login-field" htmlFor="password">
                        <span>Password</span>
                        <div className="login-input-wrap password-input-wrap">
                            <Icon name="lock" />
                            <input
                                id="password"
                                type={passwordInputType(showPassword)}
                                value={password}
                                onChange={(event) => {
                                    setPassword(event.target.value);
                                    setError("");
                                }}
                                autoComplete="current-password"
                                placeholder="Enter your password"
                            />
                            <button
                                type="button"
                                className="password-toggle"
                                onClick={() =>
                                    setShowPassword((shown) => !shown)
                                }
                                aria-label={passwordToggleLabel(showPassword)}
                            >
                                <Icon name={passwordToggleIcon(showPassword)} />
                            </button>
                        </div>
                    </label>
                    <div className="login-options">
                        <label>
                            <input
                                type="checkbox"
                                checked={remember}
                                onChange={(event) =>
                                    setRemember(event.target.checked)
                                }
                            />
                            <span>Remember me on this station</span>
                        </label>
                        <button
                            type="button"
                            onClick={() => {
                                setView("forgot");
                                setError("");
                            }}
                        >
                            Forgot password?
                        </button>
                    </div>
                    {errorMessage}
                    <button
                        type="submit"
                        className="button primary full login-submit"
                        disabled={loading}
                    >
                        {signInButtonContent}
                    </button>
                    <p className="login-help">
                        Need help? Contact Admin or IT Support
                    </p>
                </form>
            </>
        );
    } else if (view === "forgot") {
        cardContent = (
            <>
                <div className="login-heading">
                    <span className="login-access-pill">
                        <Icon name="lock" />
                        Account recovery
                    </span>
                    <h2>Forgot password?</h2>
                    <p>
                        Enter your staff email and we&apos;ll send reset
                        instructions.
                    </p>
                </div>
                <form onSubmit={submitForgot} noValidate>
                    <label className="login-field" htmlFor="email">
                        <span>Email</span>
                        <div className="login-input-wrap">
                            <Icon name="mail" />
                            <input
                                id="email"
                                type="email"
                                autoComplete="email"
                                value={email}
                                onChange={(event) => {
                                    setEmail(event.target.value);
                                    setError("");
                                }}
                                placeholder="name@ohmediastudio.ph"
                            />
                        </div>
                    </label>
                    {errorMessage}
                    <button
                        type="submit"
                        className="button primary full login-submit"
                    >
                        <span>Send reset link</span>
                        <Icon name="arrowRight" />
                    </button>
                    <button
                        type="button"
                        className="text-button full"
                        onClick={() => {
                            setView("signin");
                            setError("");
                        }}
                    >
                        Back to sign in
                    </button>
                </form>
            </>
        );
    } else {
        cardContent = (
            <div className="email-confirmation">
                <div className="confirmation-mark">
                    <Icon name="mail" />
                </div>
                <span className="login-access-pill">Reset link sent</span>
                <h2>Check your email</h2>
                <p>
                    We sent password reset instructions to{" "}
                    <strong>{email}</strong>.
                </p>
                <button
                    type="button"
                    className="button primary full login-submit"
                    onClick={() => setView("signin")}
                >
                    <span>Back to sign in</span>
                    <Icon name="arrowRight" />
                </button>
            </div>
        );
    }

    return (
        <main className="login-page">
            <section className="login-brand-panel">
                <Image
                    src={headingImage}
                    alt="OH Media studio team"
                    fill
                    sizes="(max-width: 760px) 100vw, 55vw"
                    className="login-brand-image"
                />
                <div className="login-brand">
                    <BrandLogo className="login-logo" />
                    <div>
                        <strong>OH MEDIA</strong>
                        <span>FRONT DESK · CEBU CITY</span>
                    </div>
                </div>
                <div className="login-welcome">
                    <p className="login-kicker">STAFF PORTAL</p>
                    <h1>Welcome back to the studio.</h1>
                    <p>
                        Everything you need to welcome guests, run sessions, and
                        manage the studio floor.
                    </p>
                </div>
                <small>
                    Authorized OH MEDIA staff and admin only · v2.4.0
                </small>
            </section>
            <section className="login-form-side">
                <div className="mobile-login-brand">
                    <BrandLogo className="login-logo" />
                    <div>
                        <strong>OH MEDIA</strong>
                        <span>Front desk · Cebu City</span>
                    </div>
                </div>
                <div className="login-card">{cardContent}</div>
            </section>
        </main>
    );
}
