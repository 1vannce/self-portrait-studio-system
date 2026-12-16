import type { ToastState } from "@/components/types/front-desk.types";
import Icon from "@/components/ui/Icons";

type ToastProps = {
    toast: ToastState;
    onUndo: () => void;
    onDismiss: () => void;
};

export default function Toast({ toast, onUndo, onDismiss }: ToastProps) {
    let undoButton = null;

    if (toast.undo) {
        undoButton = (
            <button type="button" className="undo" onClick={onUndo}>
                Undo
            </button>
        );
    }

    return (
        <div className="toast" role="status">
            <span>{toast.message}</span>
            {undoButton}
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
