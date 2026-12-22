import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "Sign in to OH MEDIA",
};

export default function AuthLayout({ children }: LayoutProps<"/auth">) {
    return children;
}
