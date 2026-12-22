import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";

const recordPaymentAction = vi.hoisted(() => vi.fn());
vi.mock("@/modules/payments/payment.actions", () => ({ recordPaymentAction }));

import PaymentDialog from "@/modules/payments/components/PaymentDialog";
import type { ReservationReadDTO } from "@/schemas";

const id = "550e8400-e29b-41d4-a716-446655440000";
const at = new Date("2026-12-22T10:00:00+08:00");
const unpaid: ReservationReadDTO = {
    id,
    code: "RES-ABC234",
    customerId: id,
    customerName: "Ana Reyes",
    packageId: id,
    packageName: "Squad",
    scheduledAt: at,
    pax: 4,
    pets: 0,
    occasion: null,
    backdrop: "brown",
    status: "completed",
    packagePrice: "1000.00",
    sessionMin: 30,
    overtimeIntervalMin: 15,
    overtimeRate: "150.00",
    startedAt: at,
    endedAt: at,
    overtimeCharge: "0.00",
    createdAt: at,
    updatedAt: at,
    addOns: [],
    payments: [],
};

it("retries with the balance staff first saw, even after the list refreshes", async () => {
    recordPaymentAction
        .mockRejectedValueOnce(new Error("connection lost"))
        .mockResolvedValue({
            success: false,
            code: "CONFLICT",
            error: "The balance is now 500.00.",
        });
    const props = { onClose: vi.fn(), onPaid: vi.fn() };
    const { rerender } = render(
        <PaymentDialog reservation={unpaid} {...props} />,
    );
    fireEvent.change(screen.getByLabelText(/Amount received/), {
        target: { value: "500" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Record payment" }));
    await screen.findByText(/Could not reach the server/);

    // The payment was saved, and the refresh brings it in behind the dialog.
    const refreshed = {
        ...unpaid,
        payments: [{ amount: "500.00" }],
    } as ReservationReadDTO;
    rerender(<PaymentDialog reservation={refreshed} {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Record payment" }));

    await waitFor(() => expect(recordPaymentAction).toHaveBeenCalledTimes(2));
    expect(recordPaymentAction).toHaveBeenLastCalledWith(
        expect.objectContaining({
            amount: "500",
            expectedBalance: "1000.00",
        }),
    );
    await screen.findByText(/The balance is now/);
    expect(props.onPaid).not.toHaveBeenCalled();
});
