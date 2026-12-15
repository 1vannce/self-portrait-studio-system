"use server";

import { revalidatePath } from "next/cache";

import {
    failure,
    handleActionError,
    validationFailure,
    type ActionResult,
} from "@/lib/actions";
import { requireActiveStaff, requireAdmin } from "@/lib/auth";
import {
    CreateStaffDTO,
    ResponseStaffDTO,
    UpdateStaffDTO,
    uuidSchema,
    type CreateStaffDTO as CreateStaffInput,
    type UpdateStaffDTO as UpdateStaffInput,
} from "@/schemas";

import {
    createStaff,
    deactivateStaff,
    getAllStaff,
    getStaffById,
    updateStaff,
} from "./staff.service";

const duplicateEmailConflict = {
    field: "email",
    message: "A staff account with this email already exists.",
};

export async function createStaffAction(
    staffData: CreateStaffInput,
): Promise<ActionResult<ResponseStaffDTO>> {
    try {
        const actor = await requireAdmin();

        const parsed = CreateStaffDTO.safeParse(staffData);
        if (!parsed.success) {
            return validationFailure(parsed.error);
        }

        const created = await createStaff(parsed.data, { actorId: actor.id });
        revalidatePath("/staff");

        return { success: true, data: created };
    } catch (error) {
        return handleActionError(error, {
            fallbackMessage:
                "Unable to create the staff account. Please try again.",
            conflict: duplicateEmailConflict,
        });
    }
}

export async function getAllStaffAction(): Promise<
    ActionResult<ResponseStaffDTO[]>
> {
    try {
        await requireActiveStaff();

        const staffMembers = await getAllStaff();

        return { success: true, data: staffMembers };
    } catch (error) {
        return handleActionError(error, {
            fallbackMessage:
                "Unable to load staff accounts. Please try again.",
        });
    }
}

export async function getStaffByIdAction(
    id: string,
): Promise<ActionResult<ResponseStaffDTO>> {
    try {
        await requireActiveStaff();

        const parsedId = uuidSchema.safeParse(id);
        if (!parsedId.success) {
            return validationFailure(parsedId.error);
        }

        const staffMember = await getStaffById(parsedId.data);
        if (!staffMember) {
            return failure("NOT_FOUND", "Staff account not found.");
        }

        return { success: true, data: staffMember };
    } catch (error) {
        return handleActionError(error, {
            fallbackMessage:
                "Unable to load the staff account. Please try again.",
        });
    }
}

export async function updateStaffAction(
    id: string,
    staffData: UpdateStaffInput,
): Promise<ActionResult<ResponseStaffDTO>> {
    try {
        const actor = await requireAdmin();

        const parsedId = uuidSchema.safeParse(id);
        if (!parsedId.success) {
            return validationFailure(parsedId.error);
        }

        const parsed = UpdateStaffDTO.safeParse(staffData);
        if (!parsed.success) {
            return validationFailure(parsed.error);
        }

        const updated = await updateStaff(parsedId.data, parsed.data, {
            actorId: actor.id,
        });
        if (!updated) {
            return failure("NOT_FOUND", "Staff account not found.");
        }

        revalidatePath("/staff");

        return { success: true, data: updated };
    } catch (error) {
        return handleActionError(error, {
            fallbackMessage:
                "Unable to update the staff account. Please try again.",
            conflict: duplicateEmailConflict,
        });
    }
}

export async function deactivateStaffAction(
    id: string,
): Promise<ActionResult<ResponseStaffDTO>> {
    try {
        const actor = await requireAdmin();

        const parsedId = uuidSchema.safeParse(id);
        if (!parsedId.success) {
            return validationFailure(parsedId.error);
        }

        const deactivated = await deactivateStaff(parsedId.data, {
            actorId: actor.id,
        });
        if (!deactivated) {
            return failure("NOT_FOUND", "Staff account not found.");
        }

        revalidatePath("/staff");

        return { success: true, data: deactivated };
    } catch (error) {
        return handleActionError(error, {
            fallbackMessage:
                "Unable to deactivate the staff account. Please try again.",
        });
    }
}
