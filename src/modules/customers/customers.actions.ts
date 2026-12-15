"use server";

import { revalidatePath } from "next/cache";

import {
    failure,
    handleActionError,
    validationFailure,
    type ActionResult,
} from "@/lib/actions";
import { requireActiveStaff } from "@/lib/auth";
import {
    CreateCustomerDTO,
    phoneSchema,
    ResponseCustomerDTO,
    UpdateCustomerDTO,
    uuidSchema,
    type CreateCustomerDTO as CreateCustomerInput,
    type UpdateCustomerDTO as UpdateCustomerInput,
} from "@/schemas";

import {
    createCustomer,
    getAllCustomers,
    getCustomerById,
    getCustomerByMobile,
    updateCustomer,
} from "./customers.service";

const duplicateMobileConflict = {
    field: "mobile",
    message: "A customer with this mobile number already exists.",
};

export async function createCustomerAction(
    customerData: CreateCustomerInput,
): Promise<ActionResult<ResponseCustomerDTO>> {
    try {
        const actor = await requireActiveStaff();

        const parsed = CreateCustomerDTO.safeParse(customerData);
        if (!parsed.success) {
            return validationFailure(parsed.error);
        }

        const created = await createCustomer(parsed.data, { actorId: actor.id });
        revalidatePath("/customers");

        return { success: true, data: created };
    } catch (error) {
        return handleActionError(error, {
            fallbackMessage: "Unable to create the customer. Please try again.",
            conflict: duplicateMobileConflict,
        });
    }
}

export async function getAllCustomersAction(
    limit?: number,
    offset?: number,
): Promise<ActionResult<ResponseCustomerDTO[]>> {
    try {
        await requireActiveStaff();

        const customers =
            limit === undefined && offset === undefined
                ? await getAllCustomers()
                : await getAllCustomers(limit, offset);

        return { success: true, data: customers };
    } catch (error) {
        return handleActionError(error, {
            fallbackMessage: "Unable to load customers. Please try again.",
        });
    }
}

export async function getCustomerByIdAction(
    id: string,
): Promise<ActionResult<ResponseCustomerDTO>> {
    try {
        await requireActiveStaff();

        const parsedId = uuidSchema.safeParse(id);
        if (!parsedId.success) {
            return validationFailure(parsedId.error);
        }

        const customer = await getCustomerById(parsedId.data);
        if (!customer) {
            return failure("NOT_FOUND", "Customer not found.");
        }

        return { success: true, data: customer };
    } catch (error) {
        return handleActionError(error, {
            fallbackMessage: "Unable to load the customer. Please try again.",
        });
    }
}

export async function getCustomerByMobileAction(
    mobile: string,
): Promise<ActionResult<ResponseCustomerDTO>> {
    try {
        await requireActiveStaff();

        const parsedMobile = phoneSchema.safeParse(mobile);
        if (!parsedMobile.success) {
            return validationFailure(parsedMobile.error);
        }

        const customer = await getCustomerByMobile(parsedMobile.data);
        if (!customer) {
            return failure("NOT_FOUND", "Customer not found.");
        }

        return { success: true, data: customer };
    } catch (error) {
        return handleActionError(error, {
            fallbackMessage: "Unable to load the customer. Please try again.",
        });
    }
}

export async function updateCustomerAction(
    id: string,
    customerData: UpdateCustomerInput,
): Promise<ActionResult<ResponseCustomerDTO>> {
    try {
        const actor = await requireActiveStaff();

        const parsedId = uuidSchema.safeParse(id);
        if (!parsedId.success) {
            return validationFailure(parsedId.error);
        }

        const parsed = UpdateCustomerDTO.safeParse(customerData);
        if (!parsed.success) {
            return validationFailure(parsed.error);
        }

        const updated = await updateCustomer(parsedId.data, parsed.data, {
            actorId: actor.id,
        });
        if (!updated) {
            return failure("NOT_FOUND", "Customer not found.");
        }

        revalidatePath("/customers");

        return { success: true, data: updated };
    } catch (error) {
        return handleActionError(error, {
            fallbackMessage: "Unable to update the customer. Please try again.",
            conflict: duplicateMobileConflict,
        });
    }
}
