import "server-only";

import { ActionError } from "@/lib/actions";
import {
    CreatePackageDTO,
    PackageStateDTO,
    ResponsePackageDTO,
    UpdatePackageDTO,
    UpdatePackageOvertimeDTO,
    uuidSchema,
    type CreatePackageInput,
    type UpdatePackageInput,
    type UpdatePackageOvertimeInput,
} from "@/schemas";

import {
    deactivatePackageRepo,
    getAllPackagesRepo,
    getActivePackagesRepo,
    getPackageByIdRepo,
    insertPackageRepo,
    updatePackageOvertimeRuleRepo,
    updatePackageRepo,
    type PackageMutationContext,
} from "./package.repository";
import { applyPackageUpdate, buildNewPackageState } from "./package.rules";

export type { PackageMutationContext };

const defaultMutationContext: PackageMutationContext = { actorId: null };
const invalidPackageTermsMessage =
    "Package price and session length must match its pricing type.";

function isCheckViolation(error: unknown): boolean {
    if (typeof error !== "object" || error === null) {
        return false;
    }

    if ("code" in error && error.code === "23514") {
        return true;
    }

    return "cause" in error && isCheckViolation(error.cause);
}

function toActionError(error: unknown): never {
    if (isCheckViolation(error)) {
        throw new ActionError("VALIDATION_ERROR", invalidPackageTermsMessage);
    }

    throw error;
}

export async function createPackage(
    packageData: CreatePackageInput,
    context: PackageMutationContext = defaultMutationContext,
): Promise<ResponsePackageDTO> {
    const input = CreatePackageDTO.parse(packageData);

    try {
        const state = buildNewPackageState(input);
        const created = await insertPackageRepo(state, context);

        return ResponsePackageDTO.parse(created);
    } catch (error) {
        toActionError(error);
    }
}

export async function getAllPackages(
    limit?: number,
    offset?: number,
): Promise<ResponsePackageDTO[]> {
    let packages: ResponsePackageDTO[];

    if (limit === undefined && offset === undefined) {
        packages = await getAllPackagesRepo();
    } else {
        packages = await getAllPackagesRepo(limit, offset);
    }

    return packages.map((packageRow) => ResponsePackageDTO.parse(packageRow));
}

export async function getActivePackages(
    limit?: number,
    offset?: number,
): Promise<ResponsePackageDTO[]> {
    let packages: ResponsePackageDTO[];

    if (limit === undefined && offset === undefined) {
        packages = await getActivePackagesRepo();
    } else {
        packages = await getActivePackagesRepo(limit, offset);
    }

    return packages.map((packageRow) => ResponsePackageDTO.parse(packageRow));
}

export async function getPackageById(
    id: string,
): Promise<ResponsePackageDTO | null> {
    const packageId = uuidSchema.parse(id);
    const packageRow = await getPackageByIdRepo(packageId);

    if (!packageRow) {
        return null;
    }

    return ResponsePackageDTO.parse(packageRow);
}

export async function updatePackage(
    id: string,
    packageData: UpdatePackageInput,
    context: PackageMutationContext = defaultMutationContext,
): Promise<ResponsePackageDTO | null> {
    const packageId = uuidSchema.parse(id);
    const input = UpdatePackageDTO.parse(packageData);

    try {
        const existing = await getPackageByIdRepo(packageId);

        if (!existing) {
            return null;
        }

        const existingState = PackageStateDTO.parse(existing);
        applyPackageUpdate(existingState, input);

        const updated = await updatePackageRepo(packageId, input, context);

        if (!updated) {
            return null;
        }

        return ResponsePackageDTO.parse(updated);
    } catch (error) {
        toActionError(error);
    }
}

export async function updatePackageOvertimeRule(
    overtimeData: UpdatePackageOvertimeInput,
    context: PackageMutationContext = defaultMutationContext,
): Promise<ResponsePackageDTO[]> {
    const input = UpdatePackageOvertimeDTO.parse(overtimeData);
    const updated = await updatePackageOvertimeRuleRepo(input, context);

    return updated.map((packageRow) => ResponsePackageDTO.parse(packageRow));
}

export async function deactivatePackage(
    id: string,
    context: PackageMutationContext = defaultMutationContext,
): Promise<ResponsePackageDTO | null> {
    const packageId = uuidSchema.parse(id);

    try {
        const deactivated = await deactivatePackageRepo(packageId, context);

        if (!deactivated) {
            return null;
        }

        return ResponsePackageDTO.parse(deactivated);
    } catch (error) {
        toActionError(error);
    }
}
