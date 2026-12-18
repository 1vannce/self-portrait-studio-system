"use client";

import type { PortalPackage } from "../../portal.types";
import styles from "../../portal.module.css";
import PackageOptionCard from "./PackageOptionCard";

type PackageStepProps = {
    packages: PortalPackage[];
    selectedPackageId: string;
    onSelectPackage: (option: PortalPackage) => void;
};

export default function PackageStep({
    packages,
    selectedPackageId,
    onSelectPackage,
}: PackageStepProps) {
    return (
        <>
            <section className={styles.sessionIntro}>
                <h2>Timeless memories begin here.</h2>
                <p>
                    Pick a session. You control the camera with a private
                    remote, and photos are portrait orientation.
                </p>
            </section>
            <div
                className={styles.sessionOptions}
                role="radiogroup"
                aria-label="Choose a session package"
            >
                {packages.map((option) => (
                    <PackageOptionCard
                        key={option.id}
                        option={option}
                        selected={selectedPackageId === option.id}
                        onSelect={() => onSelectPackage(option)}
                    />
                ))}
            </div>
        </>
    );
}
