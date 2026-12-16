import Image from "next/image";

import logo from "@/app/OH_MEDIA_LOGO.jpg";

type BrandLogoProps = {
    className?: string;
};

export default function BrandLogo({ className }: BrandLogoProps) {
    let badgeClass = "logo-badge";
    if (className) {
        badgeClass += ` ${className}`;
    }

    return (
        <div className={badgeClass}>
            <Image
                src={logo}
                alt="OH Media logo"
                width={58}
                height={58}
                className="logo-image"
            />
        </div>
    );
}
