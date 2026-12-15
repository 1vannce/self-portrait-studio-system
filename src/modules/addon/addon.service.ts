import "server-only";

import {
    AddonStateDTO,
    CreateAddonDTO,
    ResponseAddonDTO,
    UpdateAddonDTO,
    uuidSchema,
    type CreateAddonInput,
    type UpdateAddonInput,
} from "@/schemas";

import {
    deactivateAddonRepo,
    getActiveAddonsRepo,
    getAddonByIdRepo,
    getAllAddonsRepo,
    insertAddonRepo,
    updateAddonRepo,
    type AddonMutationContext,
} from "./addon.repository";
import { applyAddonUpdate, buildNewAddonState } from "./addon.rules";

export type { AddonMutationContext };

const defaultMutationContext: AddonMutationContext = { actorId: null };

export async function createAddon(
    addonData: CreateAddonInput,
    context: AddonMutationContext = defaultMutationContext,
): Promise<ResponseAddonDTO> {
    const input = CreateAddonDTO.parse(addonData);
    const state = buildNewAddonState(input);
    const created = await insertAddonRepo(state, context);

    return ResponseAddonDTO.parse(created);
}

export async function getAllAddons(
    limit?: number,
    offset?: number,
): Promise<ResponseAddonDTO[]> {
    let addons: ResponseAddonDTO[];

    if (limit === undefined && offset === undefined) {
        addons = await getAllAddonsRepo();
    } else {
        addons = await getAllAddonsRepo(limit, offset);
    }

    return addons.map((addonRow) => ResponseAddonDTO.parse(addonRow));
}

export async function getActiveAddons(
    limit?: number,
    offset?: number,
): Promise<ResponseAddonDTO[]> {
    let addons: ResponseAddonDTO[];

    if (limit === undefined && offset === undefined) {
        addons = await getActiveAddonsRepo();
    } else {
        addons = await getActiveAddonsRepo(limit, offset);
    }

    return addons.map((addonRow) => ResponseAddonDTO.parse(addonRow));
}

export async function getAddonById(
    id: string,
): Promise<ResponseAddonDTO | null> {
    const addonId = uuidSchema.parse(id);
    const addonRow = await getAddonByIdRepo(addonId);

    if (!addonRow) {
        return null;
    }

    return ResponseAddonDTO.parse(addonRow);
}

export async function updateAddon(
    id: string,
    addonData: UpdateAddonInput,
    context: AddonMutationContext = defaultMutationContext,
): Promise<ResponseAddonDTO | null> {
    const addonId = uuidSchema.parse(id);
    const input = UpdateAddonDTO.parse(addonData);
    const existing = await getAddonByIdRepo(addonId);

    if (!existing) {
        return null;
    }

    const existingState = AddonStateDTO.parse(existing);
    applyAddonUpdate(existingState, input);

    const updated = await updateAddonRepo(addonId, input, context);

    if (!updated) {
        return null;
    }

    return ResponseAddonDTO.parse(updated);
}

export async function deactivateAddon(
    id: string,
    context: AddonMutationContext = defaultMutationContext,
): Promise<ResponseAddonDTO | null> {
    const addonId = uuidSchema.parse(id);
    const deactivated = await deactivateAddonRepo(addonId, context);

    if (!deactivated) {
        return null;
    }

    return ResponseAddonDTO.parse(deactivated);
}
