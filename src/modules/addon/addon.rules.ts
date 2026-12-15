import {
    AddonStateDTO,
    CreateAddonDTO,
    UpdateAddonDTO,
    type AddonStateDTO as AddonState,
    type CreateAddonInput,
    type UpdateAddonInput,
} from "@/schemas";

export function buildNewAddonState(addonData: CreateAddonInput): AddonState {
    const input = CreateAddonDTO.parse(addonData);
    let isActive = true;

    if (input.isActive !== undefined) {
        isActive = input.isActive;
    }

    return AddonStateDTO.parse({
        name: input.name,
        description: input.description,
        price: input.price,
        unit: input.unit,
        allowsQuantity: input.allowsQuantity,
        isActive,
    });
}

export function applyAddonUpdate(
    existing: AddonState,
    addonData: UpdateAddonInput,
): AddonState {
    const current = AddonStateDTO.parse(existing);
    const input = UpdateAddonDTO.parse(addonData);
    const next: AddonState = { ...current };

    if (input.name !== undefined) {
        next.name = input.name;
    }

    if (input.description !== undefined) {
        next.description = input.description;
    }

    if (input.price !== undefined) {
        next.price = input.price;
    }

    if (input.unit !== undefined) {
        next.unit = input.unit;
    }

    if (input.allowsQuantity !== undefined) {
        next.allowsQuantity = input.allowsQuantity;
    }

    if (input.isActive !== undefined) {
        next.isActive = input.isActive;
    }

    return AddonStateDTO.parse(next);
}

export function isAddonQuantityAllowed(
    allowsQuantity: boolean,
    quantity: number,
): boolean {
    if (!allowsQuantity) {
        return quantity === 1;
    }

    return quantity >= 1;
}
