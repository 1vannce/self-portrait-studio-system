"use server";

import { revalidatePath } from "next/cache";

import {
    failure,
    handleActionError,
    validationFailure,
    type ActionResult,
} from "@/lib/actions";
import { requireAdmin } from "@/lib/auth";
import {
    CreatePackageDTO,
    ResponsePackageDTO,
    UpdatePackageDTO,
    UpdatePackageOvertimeDTO,
    uuidSchema,
    type CreatePackageInput,
    type UpdatePackageInput,
    type UpdatePackageOvertimeInput,
} from "@/schemas";

import {
    createPackage,
    deactivatePackage,
    getActivePackages,
    getAllPackages,
    getPackageById,
    updatePackage,
    updatePackageOvertimeRule,
} from "./package.service";

const packagePath = "/packages";

export async function createPackageAction(
    packageData: CreatePackageInput,
): Promise<ActionResult<ResponsePackageDTO>> {
    try {
        const actor = await requireAdmin();

        const parsed = CreatePackageDTO.safeParse(packageData);
        if (!parsed.success) {
            return validationFailure(parsed.error);
        }

        const created = await createPackage(parsed.data, { actorId: actor.id });
        revalidatePath(packagePath);

        return { success: true, data: created };
    } catch (error) {
        return handleActionError(error, {
            fallbackMessage: "Unable to create the package. Please try again.",
        });
    }
}

export async function getAllPackagesAction(): Promise<
    ActionResult<ResponsePackageDTO[]>
> {
    try {
        await requireAdmin();

        const packages = await getAllPackages();

        return { success: true, data: packages };
    } catch (error) {
        return handleActionError(error, {
            fallbackMessage: "Unable to load packages. Please try again.",
        });
    }
}

export async function getActivePackagesAction(): Promise<
    ActionResult<ResponsePackageDTO[]>
> {
    try {
        await requireAdmin();

        const packages = await getActivePackages();

        return { success: true, data: packages };
    } catch (error) {
        return handleActionError(error, {
            fallbackMessage: "Unable to load packages. Please try again.",
        });
    }
}

export async function getPackageByIdAction(
    id: string,
): Promise<ActionResult<ResponsePackageDTO>> {
    try {
        await requireAdmin();

        const parsedId = uuidSchema.safeParse(id);
        if (!parsedId.success) {
            return validationFailure(parsedId.error);
        }

        const packageRow = await getPackageById(parsedId.data);
        if (!packageRow) {
            return failure("NOT_FOUND", "Package not found.");
        }

        return { success: true, data: packageRow };
    } catch (error) {
        return handleActionError(error, {
            fallbackMessage: "Unable to load the package. Please try again.",
        });
    }
}

export async function updatePackageAction(
    id: string,
    packageData: UpdatePackageInput,
): Promise<ActionResult<ResponsePackageDTO>> {
    try {
        const actor = await requireAdmin();

        const parsedId = uuidSchema.safeParse(id);
        if (!parsedId.success) {
            return validationFailure(parsedId.error);
        }

        const parsed = UpdatePackageDTO.safeParse(packageData);
        if (!parsed.success) {
            return validationFailure(parsed.error);
        }

        const updated = await updatePackage(parsedId.data, parsed.data, {
            actorId: actor.id,
        });
        if (!updated) {
            return failure("NOT_FOUND", "Package not found.");
        }

        revalidatePath(packagePath);

        return { success: true, data: updated };
    } catch (error) {
        return handleActionError(error, {
            fallbackMessage: "Unable to update the package. Please try again.",
        });
    }
}

export async function updatePackageOvertimeAction(
    overtimeData: UpdatePackageOvertimeInput,
): Promise<ActionResult<ResponsePackageDTO[]>> {
    try {
        const actor = await requireAdmin();

        const parsed = UpdatePackageOvertimeDTO.safeParse(overtimeData);
        if (!parsed.success) {
            return validationFailure(parsed.error);
        }

        const updated = await updatePackageOvertimeRule(parsed.data, {
            actorId: actor.id,
        });
        revalidatePath(packagePath);

        return { success: true, data: updated };
    } catch (error) {
        return handleActionError(error, {
            fallbackMessage:
                "Unable to update the overtime rule. Please try again.",
        });
    }
}

export async function deactivatePackageAction(
    id: string,
): Promise<ActionResult<ResponsePackageDTO>> {
    try {
        const actor = await requireAdmin();

        const parsedId = uuidSchema.safeParse(id);
        if (!parsedId.success) {
            return validationFailure(parsedId.error);
        }

        const deactivated = await deactivatePackage(parsedId.data, {
            actorId: actor.id,
        });
        if (!deactivated) {
            return failure("NOT_FOUND", "Package not found.");
        }

        revalidatePath(packagePath);

        return { success: true, data: deactivated };
    } catch (error) {
        return handleActionError(error, {
            fallbackMessage:
                "Unable to deactivate the package. Please try again.",
        });
    }
}
