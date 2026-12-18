type ProgressProps = {
    step: number;
    total?: number;
    className?: string;
    itemClassName?: string;
    activeClassName?: string;
};

export default function Progress({
    step,
    total = 4,
    className = "progress",
    itemClassName,
    activeClassName = "active",
}: ProgressProps) {
    const items = Array.from({ length: total }, (_, index) => index + 1);

    return (
        <div className={className} aria-label={`Step ${step} of ${total}`}>
            {items.map((item) => {
                const classes: string[] = [];
                if (itemClassName) {
                    classes.push(itemClassName);
                }
                if (item <= step) {
                    classes.push(activeClassName);
                }

                return <span key={item} className={classes.join(" ")} />;
            })}
        </div>
    );
}
