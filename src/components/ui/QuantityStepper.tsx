"use client";

import { Minus, Plus } from "lucide-react";

/**
 * Generic quantity control. Callers pass class names so this primitive does not
 * depend on a feature's CSS module.
 */
export type QuantityStepperClassNames = {
    row?: string;
    copy?: string;
    label?: string;
    description?: string;
    control?: string;
    button?: string;
    value?: string;
};

type QuantityStepperProps = {
    label: string;
    description: string;
    value: number;
    onChange: (value: number) => void;
    min?: number;
    max?: number;
    classNames?: QuantityStepperClassNames;
};

export default function QuantityStepper({
    label,
    description,
    value,
    onChange,
    min = 0,
    max = 8,
    classNames = {},
}: QuantityStepperProps) {
    return (
        <div className={classNames.row}>
            <div className={classNames.copy}>
                <strong className={classNames.label}>{label}</strong>
                <p className={classNames.description}>{description}</p>
            </div>
            <div className={classNames.control}>
                <button
                    type="button"
                    className={classNames.button}
                    aria-label={`Remove ${label}`}
                    disabled={value <= min}
                    onClick={() => onChange(value - 1)}
                >
                    <Minus size={17} />
                </button>
                <output className={classNames.value}>{value}</output>
                <button
                    type="button"
                    className={classNames.button}
                    aria-label={`Add ${label}`}
                    disabled={value >= max}
                    onClick={() => onChange(value + 1)}
                >
                    <Plus size={17} />
                </button>
            </div>
        </div>
    );
}
