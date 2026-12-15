import { beforeEach, describe, expect, it, vi } from "vitest";

const authMocks = vi.hoisted(() => ({
    requireActiveStaff: vi.fn(),
}));

const serviceMocks = vi.hoisted(() => ({
    createCustomer: vi.fn(),
    getAllCustomers: vi.fn(),
    getCustomerById: vi.fn(),
    getCustomerByMobile: vi.fn(),
    updateCustomer: vi.fn(),
}));

const revalidatePathMock = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth", () => authMocks);
vi.mock("@/modules/customers/customers.service", () => serviceMocks);
vi.mock("next/cache", () => ({ revalidatePath: revalidatePathMock }));

import {
    createCustomerAction,
    getAllCustomersAction,
    getCustomerByIdAction,
    getCustomerByMobileAction,
    updateCustomerAction,
} from "@/modules/customers/customers.actions";

const customerId = "550e8400-e29b-41d4-a716-446655440000";
const actorId = "550e8400-e29b-41d4-a716-446655440001";
const timestamp = new Date("2026-12-16T02:00:00Z");

const actor = {
    id: actorId,
    fullName: "Ava Reyes",
    email: "ava.reyes@ohmediastudio.ph",
    role: "admin" as const,
    isActive: true,
    createdAt: timestamp,
    updatedAt: timestamp,
};

const customer = {
    id: customerId,
    fullName: "Juan dela Cruz",
    email: "juan.delacruz@example.com",
    mobile: "09171234567",
    createdAt: timestamp,
    updatedAt: timestamp,
};

describe("Customer actions", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        authMocks.requireActiveStaff.mockResolvedValue(actor);
        serviceMocks.createCustomer.mockResolvedValue(customer);
        serviceMocks.getAllCustomers.mockResolvedValue([customer]);
        serviceMocks.getCustomerById.mockResolvedValue(customer);
        serviceMocks.getCustomerByMobile.mockResolvedValue(customer);
        serviceMocks.updateCustomer.mockResolvedValue(customer);
    });

    it("requires an active staff actor to create a customer", async () => {
        authMocks.requireActiveStaff.mockRejectedValueOnce(
            new Error("unauthorized"),
        );

        const result = await createCustomerAction({
            fullName: "Juan dela Cruz",
            email: "juan.delacruz@example.com",
            mobile: "09171234567",
        });

        expect(result).toMatchObject({ success: false, code: "UNKNOWN" });
        expect(serviceMocks.createCustomer).not.toHaveBeenCalled();
    });

    it("creates a customer with a server-resolved actor id", async () => {
        const result = await createCustomerAction({
            fullName: "  Juan dela Cruz  ",
            email: "juan.delacruz@example.com",
            mobile: " 0917 123 4567 ",
        });

        expect(result).toEqual({ success: true, data: customer });
        expect(serviceMocks.createCustomer).toHaveBeenCalledWith(
            {
                fullName: "Juan dela Cruz",
                email: "juan.delacruz@example.com",
                mobile: "09171234567",
            },
            { actorId },
        );
        expect(revalidatePathMock).toHaveBeenCalledWith("/customers");
    });

    it("returns validation errors without calling the service", async () => {
        const result = await createCustomerAction({
            fullName: "",
            email: "not-an-email",
            mobile: "call-me",
        });

        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.code).toBe("VALIDATION_ERROR");
        }
        expect(serviceMocks.createCustomer).not.toHaveBeenCalled();
    });

    it("returns a conflict with a mobile field error for duplicates", async () => {
        serviceMocks.createCustomer.mockRejectedValueOnce({ code: "23505" });

        const result = await createCustomerAction({
            fullName: "Juan dela Cruz",
            email: "juan.delacruz@example.com",
            mobile: "09171234567",
        });

        expect(result).toMatchObject({
            success: false,
            code: "CONFLICT",
            fieldErrors: {
                mobile: ["A customer with this mobile number already exists."],
            },
        });
    });

    it("loads customers and returns NOT_FOUND for missing records", async () => {
        const listResult = await getAllCustomersAction();
        expect(listResult).toEqual({ success: true, data: [customer] });

        serviceMocks.getCustomerById.mockResolvedValueOnce(null);
        const missingResult = await getCustomerByIdAction(customerId);
        expect(missingResult).toEqual({
            success: false,
            code: "NOT_FOUND",
            error: "Customer not found.",
        });

        serviceMocks.getCustomerByMobile.mockResolvedValueOnce(null);
        const missingMobile = await getCustomerByMobileAction("09171234567");
        expect(missingMobile).toMatchObject({
            success: false,
            code: "NOT_FOUND",
        });
    });

    it("validates route ids and customer updates", async () => {
        const invalidId = await getCustomerByIdAction("not-a-uuid");
        expect(invalidId).toMatchObject({
            success: false,
            code: "VALIDATION_ERROR",
        });

        const updateResult = await updateCustomerAction(customerId, {
            fullName: "  Juan Cruz  ",
        });

        expect(updateResult).toEqual({ success: true, data: customer });
        expect(serviceMocks.updateCustomer).toHaveBeenCalledWith(
            customerId,
            { fullName: "Juan Cruz" },
            { actorId },
        );
        expect(revalidatePathMock).toHaveBeenCalledWith("/customers");
    });
});
