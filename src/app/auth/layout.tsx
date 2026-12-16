import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "Sign In — OH Media Self Portrait Studio",
};

export default function AuthLayout({ children }: LayoutProps<"/auth">) {
    return children;
}
