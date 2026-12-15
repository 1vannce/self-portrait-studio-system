import "server-only";

import { ActionError } from "@/lib/actions";
import {
    createStaffAuthUser,
    deleteStaffAuthUser,
    setStaffAuthAccess,
    StaffAuthConflictError,
    updateStaffAuthEmail,
} from "@/lib/supabase-admin";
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
    getStaffByAuthUserIdRepo,
    getStaffByEmailRepo,
    getStaffByIdRepo,
    insertStaffRepo,
    updateStaffRepo,
    type StaffMutationContext,
    type StaffRecord,
} from "./staff.repository";

export type { StaffMutationContext };

const defaultMutationContext: StaffMutationContext = { actorId: null };

function toResponseStaff(record: StaffRecord): ResponseStaffDTO {
    return ResponseStaffDTO.parse(record);
}

function toActionError(error: unknown): never {
    if (error instanceof LastActiveAdminError) {
        throw new ActionError("CONFLICT", error.message);
    }

    if (error instanceof StaffAuthConflictError) {
        throw new ActionError("CONFLICT", error.message);
    }

    throw error;
}

export async function createStaff(
    staffData: CreateStaffDTO,
    context: StaffMutationContext = defaultMutationContext,
): Promise<ResponseStaffDTO> {
    const input = CreateStaffDTO.parse(staffData);
    const { password, ...staffFields } = input;

    let authUser: { id: string; email: string };
    try {
        authUser = await createStaffAuthUser({
            email: staffFields.email,
            password,
        });
    } catch (error) {
        toActionError(error);
    }

    try {
        const created = await insertStaffRepo(
            { ...staffFields, authUserId: authUser.id },
            context,
        );
        return toResponseStaff(created);
    } catch (error) {
        try {
            await deleteStaffAuthUser(authUser.id);
        } catch {
            // Preserve the original failure so the admin can retry safely.
        }
        throw error;
    }
}

export async function getAllStaff(): Promise<ResponseStaffDTO[]> {
    const staffMembers = await getAllStaffRepo();
    return staffMembers.map(toResponseStaff);
}

export async function getStaffById(
    id: string,
): Promise<ResponseStaffDTO | null> {
    const staffId = uuidSchema.parse(id);
    const staffMember = await getStaffByIdRepo(staffId);

    return staffMember ? toResponseStaff(staffMember) : null;
}

export async function getStaffByEmail(
    email: string,
): Promise<ResponseStaffDTO | null> {
    const normalizedEmail = emailSchema.parse(email.trim());
    const staffMember = await getStaffByEmailRepo(normalizedEmail);

    return staffMember ? toResponseStaff(staffMember) : null;
}

export async function getStaffByAuthUserId(
    authUserId: string,
): Promise<ResponseStaffDTO | null> {
    const staffMember = await getStaffByAuthUserIdRepo(authUserId);

    return staffMember ? toResponseStaff(staffMember) : null;
}

export async function updateStaff(
    id: string,
    staffData: UpdateStaffDTO,
    context: StaffMutationContext = defaultMutationContext,
): Promise<ResponseStaffDTO | null> {
    const staffId = uuidSchema.parse(id);
    const input = UpdateStaffDTO.parse(staffData);

    try {
        const updated = await updateStaffRepo(staffId, input, context);
        if (!updated) {
            return null;
        }

        if (updated.authUserId) {
            if (input.email !== undefined) {
                const previous = await getStaffByIdRepo(staffId);
                if (
                    previous &&
                    previous.email.toLowerCase() !==
                        updated.email.toLowerCase()
                ) {
                    await updateStaffAuthEmail(
                        updated.authUserId,
                        updated.email,
                    );
                }
            }
            if (input.isActive !== undefined) {
                await setStaffAuthAccess(updated.authUserId, updated.isActive);
            }
        }

        return toResponseStaff(updated);
    } catch (error) {
        toActionError(error);
    }
}

export async function deactivateStaff(
    id: string,
    context: StaffMutationContext = defaultMutationContext,
): Promise<ResponseStaffDTO | null> {
    const staffId = uuidSchema.parse(id);

    try {
        const deactivated = await deactivateStaffRepo(staffId, context);
        if (!deactivated) {
            return null;
        }

        if (deactivated.authUserId) {
            await setStaffAuthAccess(deactivated.authUserId, false);
        }

        return toResponseStaff(deactivated);
    } catch (error) {
        toActionError(error);
    }
}
