import {
    CreatePackageDTO,
    PackageStateDTO,
    UpdatePackageDTO,
    type CreatePackageInput,
    type PackageStateDTO as PackageState,
    type UpdatePackageInput,
} from "@/schemas";

export function buildNewPackageState(
    packageData: CreatePackageInput,
): PackageState {
    const input = CreatePackageDTO.parse(packageData);

    let price: string | null = null;
    let sessionMin: number | null = null;
    let isActive = true;
    let includedPax = 1;

    if (input.isQuoteOnly) {
        price = null;
        sessionMin = null;
    } else {
        if (input.price !== undefined) {
            price = input.price;
        }

        if (input.sessionMin !== undefined) {
            sessionMin = input.sessionMin;
        }
    }

    if (input.isActive !== undefined) {
        isActive = input.isActive;
    }

    if (input.includedPax !== undefined) {
        includedPax = input.includedPax;
    }

    return PackageStateDTO.parse({
        name: input.name,
        inclusions: input.inclusions,
        isQuoteOnly: input.isQuoteOnly,
        price,
        maxPax: input.maxPax,
        includedPax,
        sessionMin,
        selectionMin: input.selectionMin,
        overtimeIntervalMin: input.overtimeIntervalMin,
        overtimeRate: input.overtimeRate,
        isActive,
    });
}

export function applyPackageUpdate(
    existing: PackageState,
    packageData: UpdatePackageInput,
): PackageState {
    const current = PackageStateDTO.parse(existing);
    const input = UpdatePackageDTO.parse(packageData);
    const next: PackageState = { ...current };

    if (input.name !== undefined) {
        next.name = input.name;
    }

    if (input.inclusions !== undefined) {
        next.inclusions = input.inclusions;
    }

    if (input.isQuoteOnly !== undefined) {
        next.isQuoteOnly = input.isQuoteOnly;
    }

    if (input.price !== undefined) {
        next.price = input.price;
    }

    if (input.maxPax !== undefined) {
        next.maxPax = input.maxPax;
    }

    if (input.includedPax !== undefined) {
        next.includedPax = input.includedPax;
    }

    if (input.sessionMin !== undefined) {
        next.sessionMin = input.sessionMin;
    }

    if (input.selectionMin !== undefined) {
        next.selectionMin = input.selectionMin;
    }

    if (input.overtimeIntervalMin !== undefined) {
        next.overtimeIntervalMin = input.overtimeIntervalMin;
    }

    if (input.overtimeRate !== undefined) {
        next.overtimeRate = input.overtimeRate;
    }

    if (input.isActive !== undefined) {
        next.isActive = input.isActive;
    }

    const switchesToQuoteOnly =
        input.isQuoteOnly === true && current.isQuoteOnly === false;

    if (switchesToQuoteOnly) {
        if (input.price === undefined) {
            next.price = null;
        }

        if (input.sessionMin === undefined) {
            next.sessionMin = null;
        }
    }

    return PackageStateDTO.parse(next);
}
