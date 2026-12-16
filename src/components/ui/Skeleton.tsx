import type { CSSProperties } from "react";

type SkeletonProps = {
    className?: string;
    style?: CSSProperties;
};

export default function Skeleton({ className, style }: SkeletonProps) {
    let skeletonClass = "skeleton";
    if (className) {
        skeletonClass += ` ${className}`;
    }

    return <span className={skeletonClass} style={style} aria-hidden="true" />;
}
