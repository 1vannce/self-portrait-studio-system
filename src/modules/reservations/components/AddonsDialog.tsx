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

const stepperClasses = { row: "stepper", control: "stepper-control" };

/** Adds or takes off add-ons. Each change is saved as it is made. */
export default function AddonsDialog({
    reservation,
    onClose,
    onChanged,
}: AddonsDialogProps) {
    const [addons, setAddons] = useState<ResponseAddonDTO[] | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);
    const { busy, error, run } = useAction<ReservationReadDTO>(onChanged);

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
    } else if (addons) {
        content = (
            <div className="stepper-grid" aria-busy={busy}>
                {addons.map((addon) => {
                    const line = reservation.addOns.find(
                        (item) => item.addonId === addon.id,
                    );
                    const quantity = line?.quantity ?? 0;
                    let min = 0;
                    if (reservation.status === "completed") {
                        min = quantity;
                    }
                    let max = 1;
                    if (addon.allowsQuantity) {
                        max = 20;
                    }
                    return (
                        <QuantityStepper
                            key={addon.id}
                            label={addon.name}
                            description={peso(
                                toCentavos(line?.unitPrice ?? addon.price),
                            )}
                            value={quantity}
                            min={min}
                            max={max}
                            classNames={stepperClasses}
                            onChange={(next) =>
                                void run(() =>
                                    setReservationAddonAction(reservation.id, {
                                        addonId: addon.id,
                                        quantity: next,
                                    }),
                                )
                            }
                        />
                    );
                })}
            </div>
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
                <button
                    type="button"
                    className="button primary"
                    disabled={busy}
                    onClick={onClose}
                >
                    Done
                </button>
            </div>
        </Modal>
    );
}
