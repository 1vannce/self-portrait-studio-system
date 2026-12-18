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
    CreateAddonDTO,
    ResponseAddonDTO,
    UpdateAddonDTO,
    uuidSchema,
    type CreateAddonInput,
    type UpdateAddonInput,
} from "@/schemas";

import {
    createAddon,
    deactivateAddon,
    getActiveAddons,
    getAllAddons,
    getAddonById,
    updateAddon,
} from "./addon.service";

const addonPath = "/packages";

export async function createAddonAction(
    addonData: CreateAddonInput,
): Promise<ActionResult<ResponseAddonDTO>> {
    try {
        const actor = await requireAdmin();
        const parsed = CreateAddonDTO.safeParse(addonData);

        if (!parsed.success) {
            return validationFailure(parsed.error);
        }

        const created = await createAddon(parsed.data, { actorId: actor.id });
        revalidatePath(addonPath);

        return { success: true, data: created };
    } catch (error) {
        return handleActionError(error, {
            fallbackMessage: "Unable to create the add-on. Please try again.",
        });
    }
}

export async function getAllAddonsAction(): Promise<
    ActionResult<ResponseAddonDTO[]>
> {
    try {
        await requireAdmin();
        const addons = await getAllAddons();

        return { success: true, data: addons };
    } catch (error) {
        return handleActionError(error, {
            fallbackMessage: "Unable to load add-ons. Please try again.",
        });
    }
}

export async function getActiveAddonsAction(): Promise<
    ActionResult<ResponseAddonDTO[]>
> {
    try {
        await requireAdmin();
        const addons = await getActiveAddons();

        return { success: true, data: addons };
    } catch (error) {
        return handleActionError(error, {
            fallbackMessage: "Unable to load add-ons. Please try again.",
        });
    }
}

export async function getAddonByIdAction(
    id: string,
): Promise<ActionResult<ResponseAddonDTO>> {
    try {
        await requireAdmin();
        const parsedId = uuidSchema.safeParse(id);

        if (!parsedId.success) {
            return validationFailure(parsedId.error);
        }

        const addonRow = await getAddonById(parsedId.data);

        if (!addonRow) {
            return failure("NOT_FOUND", "Add-on not found.");
        }

        return { success: true, data: addonRow };
    } catch (error) {
        return handleActionError(error, {
            fallbackMessage: "Unable to load the add-on. Please try again.",
        });
    }
}

export async function updateAddonAction(
    id: string,
    addonData: UpdateAddonInput,
): Promise<ActionResult<ResponseAddonDTO>> {
    try {
        const actor = await requireAdmin();
        const parsedId = uuidSchema.safeParse(id);

        if (!parsedId.success) {
            return validationFailure(parsedId.error);
        }

        const parsed = UpdateAddonDTO.safeParse(addonData);

        if (!parsed.success) {
            return validationFailure(parsed.error);
        }

        const updated = await updateAddon(parsedId.data, parsed.data, {
            actorId: actor.id,
        });

        if (!updated) {
            return failure("NOT_FOUND", "Add-on not found.");
        }

        revalidatePath(addonPath);

        return { success: true, data: updated };
    } catch (error) {
        return handleActionError(error, {
            fallbackMessage: "Unable to update the add-on. Please try again.",
        });
    }
}

export async function deactivateAddonAction(
    id: string,
): Promise<ActionResult<ResponseAddonDTO>> {
    try {
        const actor = await requireAdmin();
        const parsedId = uuidSchema.safeParse(id);

        if (!parsedId.success) {
            return validationFailure(parsedId.error);
        }

        const deactivated = await deactivateAddon(parsedId.data, {
            actorId: actor.id,
        });

        if (!deactivated) {
            return failure("NOT_FOUND", "Add-on not found.");
        }

        revalidatePath(addonPath);

        return { success: true, data: deactivated };
    } catch (error) {
        return handleActionError(error, {
            fallbackMessage:
                "Unable to deactivate the add-on. Please try again.",
        });
    }
}
