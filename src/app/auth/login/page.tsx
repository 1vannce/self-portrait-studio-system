"use client";

import LogInForm from "@/modules/staff/components/loginForm";

export default function LoginPage() {
    return (
        <section className="w-full max-w-sm rounded-3xl border border-zinc-200 bg-white p-10 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
            <p className="text-sm font-medium tracking-[0.2em] text-zinc-500 uppercase">
                Self Portrait Studio
            </p>
            <h1 className="mt-4 text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
                Sign in
            </h1>
            <LogInForm />
        </section>
    );
}
