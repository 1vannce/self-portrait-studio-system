"use client";

import { useRef, useState } from "react";

import Modal from "@/components/ui/Modal";
import { formatDateTime } from "@/lib/format";

import type { CustomerBookingLink } from "../booking-links.actions";

type BookingLinkDialogProps = {
    customerName: string;
    link: CustomerBookingLink;
    onClose: () => void;
};

type CopyState = "idle" | "copied" | "failed";

const copyMessages: Record<CopyState, string> = {
    idle: "",
    copied: "Link copied. Paste it in your message to the customer.",
    failed: "The browser blocked copying. The link is selected, so copy it yourself.",
};

/** Shows a new booking link once, for staff to copy and send. */
export default function BookingLinkDialog({
    customerName,
    link,
    onClose,
}: BookingLinkDialogProps) {
    const linkInput = useRef<HTMLInputElement>(null);
    const [copyState, setCopyState] = useState<CopyState>("idle");

    async function handleCopy() {
        try {
            await navigator.clipboard.writeText(link.bookingUrl);
            setCopyState("copied");
        } catch {
            linkInput.current?.select();
            setCopyState("failed");
        }
    }

    return (
        <Modal
            title={`Booking link for ${customerName}`}
            description={`Works for one booking, until ${formatDateTime(link.expiresAt)}.`}
            busy={false}
            onClose={onClose}
        >
            <div className="modal-content form-grid">
                <div className="field">
                    <label htmlFor="booking-link-url">Link</label>
                    <input
                        id="booking-link-url"
                        ref={linkInput}
                        readOnly
                        value={link.bookingUrl}
                        onFocus={(event) => event.target.select()}
                    />
                </div>
                <p className="field-hint">
                    The app does not send it. Copy the link and send it only to{" "}
                    {customerName}, because anyone who has it can book as them.
                </p>
                <p className="field-hint">
                    The link is not shown again after you close this. If you
                    lose it, create a new one.
                </p>
                <p className="field-hint" role="status">
                    {copyMessages[copyState]}
                </p>
            </div>
            <div className="modal-footer">
                <button
                    type="button"
                    className="button secondary"
                    onClick={onClose}
                >
                    Close
                </button>
                <button
                    type="button"
                    className="button primary"
                    autoFocus
                    onClick={() => void handleCopy()}
                >
                    Copy link
                </button>
            </div>
        </Modal>
    );
}
