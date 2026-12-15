import "server-only";

import { ActionError, isUniqueViolation } from "@/lib/actions";
import {
    CreateCustomerDTO,
    phoneSchema,
    ResponseCustomerDTO,
    UpdateCustomerDTO,
    uuidSchema,
} from "@/schemas";

import {
    getAllCustomersRepo,
    getCustomerByIdRepo,
    getCustomerByMobileRepo,
    insertCustomerRepo,
    updateCustomerRepo,
    type CustomerMutationContext,
} from "./customers.repository";

export type { CustomerMutationContext };

const defaultMutationContext: CustomerMutationContext = { actorId: null };
const duplicateMobileMessage =
    "A customer with this mobile number already exists.";

function toActionError(error: unknown): never {
    if (isUniqueViolation(error)) {
        throw new ActionError("CONFLICT", duplicateMobileMessage);
    }

    throw error;
}

export async function createCustomer(
    customerData: CreateCustomerDTO,
    context: CustomerMutationContext = defaultMutationContext,
): Promise<ResponseCustomerDTO> {
    const input = CreateCustomerDTO.parse(customerData);

    try {
        return await insertCustomerRepo(input, context);
    } catch (error) {
        toActionError(error);
    }
}

export async function getAllCustomers(
    limit?: number,
    offset?: number,
): Promise<ResponseCustomerDTO[]> {
    const customers =
        limit === undefined && offset === undefined
            ? await getAllCustomersRepo()
            : await getAllCustomersRepo(limit, offset);

    return customers.map((customer) => ResponseCustomerDTO.parse(customer));
}

export async function getCustomerById(
    id: string,
): Promise<ResponseCustomerDTO | null> {
    const customerId = uuidSchema.parse(id);
    const customer = await getCustomerByIdRepo(customerId);

    return customer ? ResponseCustomerDTO.parse(customer) : null;
}

export async function getCustomerByMobile(
    mobile: string,
): Promise<ResponseCustomerDTO | null> {
    const normalizedMobile = phoneSchema.parse(mobile);
    const customer = await getCustomerByMobileRepo(normalizedMobile);

    return customer ? ResponseCustomerDTO.parse(customer) : null;
}

export async function updateCustomer(
    id: string,
    customerData: UpdateCustomerDTO,
    context: CustomerMutationContext = defaultMutationContext,
): Promise<ResponseCustomerDTO | null> {
    const customerId = uuidSchema.parse(id);
    const input = UpdateCustomerDTO.parse(customerData);

    try {
        const updated = await updateCustomerRepo(
            customerId,
            input,
            context,
        );

        return updated ? ResponseCustomerDTO.parse(updated) : null;
    } catch (error) {
        toActionError(error);
    }
}
