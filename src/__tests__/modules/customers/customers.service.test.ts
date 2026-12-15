import { beforeEach, describe, expect, it, vi } from "vitest";

import { ActionError } from "@/lib/actions";

const repoMocks = vi.hoisted(() => ({
    insertCustomerRepo: vi.fn(),
    getAllCustomersRepo: vi.fn(),
    getCustomerByIdRepo: vi.fn(),
    getCustomerByMobileRepo: vi.fn(),
    updateCustomerRepo: vi.fn(),
}));

vi.mock("@/modules/customers/customers.repository", () => repoMocks);

import {
    createCustomer,
    getAllCustomers,
    getCustomerById,
    getCustomerByMobile,
    updateCustomer,
} from "@/modules/customers/customers.service";

const customerId = "550e8400-e29b-41d4-a716-446655440000";
const actorId = "550e8400-e29b-41d4-a716-446655440001";
const timestamp = new Date("2026-12-16T02:00:00Z");

const customerRow = {
    id: customerId,
    fullName: "Juan dela Cruz",
    email: "juan.delacruz@example.com",
    mobile: "09171234567",
    createdAt: timestamp,
    updatedAt: timestamp,
};

describe("Customer service", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("validates and normalizes customer data before creating", async () => {
        repoMocks.insertCustomerRepo.mockResolvedValue(customerRow);

        const result = await createCustomer(
            {
                fullName: "  Juan dela Cruz  ",
                email: "juan.delacruz@example.com",
                mobile: " +63 917 123 4567 ",
            },
            { actorId },
        );

        expect(repoMocks.insertCustomerRepo).toHaveBeenCalledWith(
            {
                fullName: "Juan dela Cruz",
                email: "juan.delacruz@example.com",
                mobile: "09171234567",
            },
            { actorId },
        );
        expect(result).toEqual(customerRow);
    });

    it("rejects invalid customer input before calling the repository", async () => {
        await expect(
            createCustomer({
                fullName: "",
                email: "not-an-email",
                mobile: "call-me",
            }),
        ).rejects.toThrow();

        expect(repoMocks.insertCustomerRepo).not.toHaveBeenCalled();
    });

    it("maps a duplicate mobile unique violation to a conflict error", async () => {
        repoMocks.insertCustomerRepo.mockRejectedValue({ code: "23505" });

        await expect(
            createCustomer(
                {
                    fullName: "Juan dela Cruz",
                    email: "juan.delacruz@example.com",
                    mobile: "09171234567",
                },
                { actorId },
            ),
        ).rejects.toMatchObject({
            name: ActionError.name,
            code: "CONFLICT",
            message: "A customer with this mobile number already exists.",
        });
    });

    it("validates and normalizes mobile lookups", async () => {
        repoMocks.getCustomerByMobileRepo.mockResolvedValue(customerRow);

        const result = await getCustomerByMobile(" 0917 123 4567 ");

        expect(repoMocks.getCustomerByMobileRepo).toHaveBeenCalledWith(
            "09171234567",
        );
        expect(result).toEqual(customerRow);
    });

    it("returns null when a customer is not found", async () => {
        repoMocks.getCustomerByIdRepo.mockResolvedValue(null);

        const result = await getCustomerById(customerId);

        expect(result).toBeNull();
    });

    it("lists customers without passing pagination when omitted", async () => {
        repoMocks.getAllCustomersRepo.mockResolvedValue([customerRow]);

        const result = await getAllCustomers();

        expect(repoMocks.getAllCustomersRepo).toHaveBeenCalledWith();
        expect(result).toEqual([customerRow]);
    });

    it("forwards update context and maps duplicate mobile to a conflict", async () => {
        const updated = { ...customerRow, fullName: "Juan Cruz" };
        repoMocks.updateCustomerRepo.mockResolvedValue(updated);

        const result = await updateCustomer(
            customerId,
            { fullName: "  Juan Cruz  " },
            { actorId },
        );

        expect(repoMocks.updateCustomerRepo).toHaveBeenCalledWith(
            customerId,
            { fullName: "Juan Cruz" },
            { actorId },
        );
        expect(result).toEqual(updated);

        repoMocks.updateCustomerRepo.mockRejectedValueOnce({
            cause: { code: "23505" },
        });

        await expect(
            updateCustomer(customerId, { mobile: "09171234567" }, { actorId }),
        ).rejects.toMatchObject({
            name: ActionError.name,
            code: "CONFLICT",
        });
    });
});
