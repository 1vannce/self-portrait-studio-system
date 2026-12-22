"use client";

import { useEffect, useState } from "react";

import { peso, toCentavos } from "@/components/types/currency.types";
import Modal, { FormError } from "@/components/ui/Modal";
import QuantityStepper from "@/components/ui/QuantityStepper";
import { useAction } from "@/lib/use-action";
import type { ReservationReadDTO, ResponseAddonDTO } from "@/schemas";

import {
    getBookingOptionsAction,
    setReservationAddonAction,
} from "../reservation.actions";

type AddonsDialogProps = {
    reservation: ReservationReadDTO;
    onClose: () => void;
    onChanged: (reservation: ReservationReadDTO) => void;
};

type Change = { addonId: string; name: string; quantity: number; price: string };

const stepperClasses = { row: "stepper", control: "stepper-control" };

/** Adds or takes off add-ons. Each change is saved as it is made. */
export default function AddonsDialog({
    reservation,
    onClose,
    onChanged,
}: AddonsDialogProps) {
    const [addons, setAddons] = useState<ResponseAddonDTO[] | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [toConfirm, setToConfirm] = useState<Change | null>(null);
    const { busy, error, run } = useAction<ReservationReadDTO>((updated) => {
        setToConfirm(null);
        onChanged(updated);
    });
    const isCompleted = reservation.status === "completed";

    function save({ addonId, quantity }: Change) {
        void run(() =>
            setReservationAddonAction(reservation.id, { addonId, quantity }),
        );
    }

    function change(next: Change) {
        // Nothing can be taken off a completed session, so ask first.
        if (isCompleted) {
            setToConfirm(next);
            return;
        }
        save(next);
    }

    useEffect(() => {
        let active = true;

        async function load() {
            try {
                const result = await getBookingOptionsAction();
                if (!active) {
                    return;
                }
                if (result.success) {
                    setAddons(result.data.addons);
                    return;
                }
                setLoadError(result.error);
            } catch {
                if (active) {
                    setLoadError("Unable to load add-ons. Please try again.");
                }
            }
        }

        void load();
        return () => {
            active = false;
        };
    }, []);

    let content = <p className="field-hint">Loading add-ons…</p>;
    if (loadError) {
        content = <p className="field-error">{loadError}</p>;
    } else if (toConfirm) {
        content = (
            <p>
                Add {toConfirm.name} for {toConfirm.price}? The session is
                completed, so it cannot be taken off the bill afterwards.
            </p>
        );
    } else if (addons) {
        content = (
            <div className="stepper-grid" aria-busy={busy}>
                {addonRows(addons, reservation).map((row) => {
                    let min = 0;
                    if (isCompleted) {
                        min = row.quantity;
                    }
                    const price = peso(toCentavos(row.unitPrice));
                    return (
                        <QuantityStepper
                            key={row.addonId}
                            label={row.name}
                            description={price}
                            value={row.quantity}
                            min={min}
                            max={row.max}
                            classNames={stepperClasses}
                            onChange={(quantity) =>
                                change({
                                    addonId: row.addonId,
                                    name: row.name,
                                    quantity,
                                    price,
                                })
                            }
                        />
                    );
                })}
            </div>
        );
    }

    let footer = (
        <button
            type="button"
            className="button primary"
            disabled={busy}
            onClick={onClose}
        >
            Done
        </button>
    );
    if (toConfirm) {
        footer = (
            <>
                <button
                    type="button"
                    className="button secondary"
                    autoFocus
                    disabled={busy}
                    onClick={() => setToConfirm(null)}
                >
                    Go back
                </button>
                <button
                    type="button"
                    className="button primary"
                    disabled={busy}
                    aria-busy={busy}
                    onClick={() => save(toConfirm)}
                >
                    Add to bill
                </button>
            </>
        );
    }

    return (
        <Modal
            title="Add-ons"
            description={`${reservation.customerName}, ${reservation.code}`}
            busy={busy}
            onClose={onClose}
        >
            <div className="modal-content addon-editor-content form-grid">
                <FormError message={error} />
                {content}
            </div>
            <div className="modal-footer">
                {footer}
            </div>
        </Modal>
    );
}

type AddonRow = {
    addonId: string;
    name: string;
    unitPrice: string;
    quantity: number;
    max: number;
};

/**
 * Every add-on staff can change: the ones offered now, plus any on this
 * reservation that are no longer offered, which can only be taken off.
 */
function addonRows(
    offered: ResponseAddonDTO[],
    reservation: ReservationReadDTO,
): AddonRow[] {
    const rows = offered.map((addon) => {
        const line = reservation.addOns.find(
            (item) => item.addonId === addon.id,
        );
        let max = 1;
        if (addon.allowsQuantity) {
            max = 20;
        }
        return {
            addonId: addon.id,
            name: addon.name,
            unitPrice: line?.unitPrice ?? addon.price,
            quantity: line?.quantity ?? 0,
            max,
        };
    });
    for (const line of reservation.addOns) {
        if (!offered.some((addon) => addon.id === line.addonId)) {
            rows.push({
                addonId: line.addonId,
                name: line.name,
                unitPrice: line.unitPrice,
                quantity: line.quantity,
                max: line.quantity,
            });
        }
    }
    return rows;
}
