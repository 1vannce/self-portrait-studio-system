import "server-only";

import { ActionError } from "@/lib/actions";
import {
    CreateStaffDTO,
    emailSchema,
    ResponseStaffDTO,
    UpdateStaffDTO,
    uuidSchema,
} from "@/schemas";

import { LastActiveAdminError } from "./staff.errors";
import {
    deactivateStaffRepo,
    getAllStaffRepo,
    getStaffByEmailRepo,
    getStaffByIdRepo,
    insertStaffRepo,
    updateStaffRepo,
    type StaffMutationContext,
} from "./staff.repository";

export type { StaffMutationContext };

const defaultMutationContext: StaffMutationContext = { actorId: null };

function toActionError(error: unknown): never {
    if (error instanceof LastActiveAdminError) {
        throw new ActionError("CONFLICT", error.message);
    }

    throw error;
}

export async function createStaff(
    staffData: CreateStaffDTO,
    context: StaffMutationContext = defaultMutationContext,
): Promise<ResponseStaffDTO> {
    const input = CreateStaffDTO.parse(staffData);

    return insertStaffRepo(input, context);
}

export async function getAllStaff(): Promise<ResponseStaffDTO[]> {
    return getAllStaffRepo();
}

export async function getStaffById(
    id: string,
): Promise<ResponseStaffDTO | null> {
    const staffId = uuidSchema.parse(id);

    return getStaffByIdRepo(staffId);
}

export async function getStaffByEmail(
    email: string,
): Promise<ResponseStaffDTO | null> {
    const normalizedEmail = emailSchema.parse(email.trim());

    return getStaffByEmailRepo(normalizedEmail);
}

export async function updateStaff(
    id: string,
    staffData: UpdateStaffDTO,
    context: StaffMutationContext = defaultMutationContext,
): Promise<ResponseStaffDTO | null> {
    const staffId = uuidSchema.parse(id);
    const input = UpdateStaffDTO.parse(staffData);

    try {
        return await updateStaffRepo(staffId, input, context);
    } catch (error) {
        return toActionError(error);
    }
}

export async function deactivateStaff(
    id: string,
    context: StaffMutationContext = defaultMutationContext,
): Promise<ResponseStaffDTO | null> {
    const staffId = uuidSchema.parse(id);

    try {
        return await deactivateStaffRepo(staffId, context);
    } catch (error) {
        return toActionError(error);
    }
}
