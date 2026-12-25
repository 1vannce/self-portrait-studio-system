import { beforeEach, describe, expect, it, vi } from "vitest";

import { ActionError } from "@/lib/actions";

const authMocks = vi.hoisted(() => ({
    requireActiveStaff: vi.fn(),
    requireAdmin: vi.fn(),
}));
const serviceMocks = vi.hoisted(() => ({
    recordPayment: vi.fn(),
    reversePayment: vi.fn(),
}));
vi.mock("@/lib/auth", () => authMocks);
vi.mock("@/modules/payments/payment.service", () => serviceMocks);

import { reversePaymentAction } from "@/modules/payments/payment.actions";

const paymentId = "550e8400-e29b-41d4-a716-446655440030";
const actorId = "550e8400-e29b-41d4-a716-446655440010";

describe("reversePaymentAction", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        authMocks.requireAdmin.mockResolvedValue({ id: actorId });
        serviceMocks.reversePayment.mockResolvedValue({ id: "reservation" });
    });

    it("reverses as the signed-in admin", async () => {
        const result = await reversePaymentAction({
            paymentId,
            reason: "Wrong amount",
        });
        expect(result).toEqual({ success: true, data: { id: "reservation" } });
        expect(serviceMocks.reversePayment).toHaveBeenCalledWith(
            { paymentId, reason: "Wrong amount" },
            { actorId },
        );
    });

    it("refuses staff who are not admins", async () => {
        authMocks.requireAdmin.mockRejectedValue(
            new ActionError("FORBIDDEN", "Admin access is required."),
        );
        const result = await reversePaymentAction({
            paymentId,
            reason: "Wrong amount",
        });
        expect(result).toMatchObject({ success: false, code: "FORBIDDEN" });
        expect(serviceMocks.reversePayment).not.toHaveBeenCalled();
    });

    it("needs a reason and refuses extra fields", async () => {
        const blank = await reversePaymentAction({ paymentId, reason: "  " });
        expect(blank).toMatchObject({
            code: "VALIDATION_ERROR",
            fieldErrors: { reason: ["Enter why this payment is wrong."] },
        });
        const extra = await reversePaymentAction({
            paymentId,
            reason: "Wrong amount",
            staffId: actorId,
        } as never);
        expect(extra).toMatchObject({ code: "VALIDATION_ERROR" });
        expect(serviceMocks.reversePayment).not.toHaveBeenCalled();
    });

    it("explains a second reversal that got in at the same moment", async () => {
        serviceMocks.reversePayment.mockRejectedValue({ code: "23505" });
        const result = await reversePaymentAction({
            paymentId,
            reason: "Wrong amount",
        });
        expect(result).toMatchObject({
            code: "CONFLICT",
            error: "This payment is already reversed. Reload the page to see it.",
        });
    });
});
