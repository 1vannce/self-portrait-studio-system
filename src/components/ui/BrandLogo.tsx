import Image from "next/image";

import logo from "@/components/media/oh-media-logo.png";

type BrandLogoProps = {
    className?: string;
};

export default function BrandLogo({ className }: BrandLogoProps) {
    let badgeClass = "logo-badge";
    if (className) {
        badgeClass = `${badgeClass} ${className}`;
    }

    return (
        <div className={badgeClass}>
            <Image
                src={logo}
                alt="OH Media logo"
                width={1040}
                height={1040}
                className="logo-image"
            />
        </div>
    );
}
