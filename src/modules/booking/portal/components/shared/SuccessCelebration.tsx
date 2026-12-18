import { cx } from "../../portal.utils";
import styles from "../../portal.module.css";

type SuccessCelebrationProps = {
    celebrate: boolean;
};

export default function SuccessCelebration({
    celebrate,
}: SuccessCelebrationProps) {
    return (
        <div
            className={cx(styles.successCelebration, celebrate && styles.celebrate)}
            aria-hidden="true"
        >
            {renderConfetti(celebrate)}
            <div className={styles.successIcon}>
                <svg viewBox="0 0 48 48" role="presentation">
                    <circle cx="24" cy="24" r="21" />
                    <path d="m14.5 24.5 6.3 6.2 13-14" />
                </svg>
            </div>
        </div>
    );
}

function renderConfetti(celebrate: boolean) {
    if (!celebrate) {
        return null;
    }

    const pieces = Array.from({ length: 10 }, (_, index) => index);
    return (
        <div className={styles.confettiBurst}>
            {pieces.map((piece) => (
                <span key={piece} />
            ))}
        </div>
    );
}
