import Icon from "@/components/ui/Icons";

type ToastProps = { message: string; onDismiss: () => void };

export default function Toast({ message, onDismiss }: ToastProps) {
    return (
        <div className="toast" role="status">
            <span>{message}</span>
            <button
                type="button"
                className="toast-close"
                aria-label="Dismiss notification"
                onClick={onDismiss}
            >
                <Icon name="close" />
            </button>
        </div>
    );
}
