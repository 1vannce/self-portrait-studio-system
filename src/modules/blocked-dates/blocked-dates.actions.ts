"use server";

import {
    handleActionError,
    validationFailure,
    type ActionResult,
} from "@/lib/actions";
import { requireAdmin } from "@/lib/auth";
import {
    CreateBlockedDateDTO,
    uuidSchema,
    type ResponseBlockedDateDTO,
} from "@/schemas";

import {
    blockDate,
    listUpcomingBlockedDates,
    unblockDate,
    type BlockedDateRecord,
} from "./blocked-dates.service";

export async function getBlockedDatesAction(): Promise<
    ActionResult<BlockedDateRecord[]>
> {
    try {
        await requireAdmin();
        return { success: true, data: await listUpcomingBlockedDates() };
    } catch (error) {
        return handleActionError(error, {
            fallbackMessage: "Unable to load blocked dates. Please try again.",
        });
    }
}

export async function blockDateAction(
    input: CreateBlockedDateDTO,
): Promise<ActionResult<ResponseBlockedDateDTO>> {
    try {
        const actor = await requireAdmin();
        const parsed = CreateBlockedDateDTO.safeParse(input);
        if (!parsed.success) {
            return validationFailure(parsed.error);
        }
        const created = await blockDate(parsed.data, { actorId: actor.id });
        return { success: true, data: created };
    } catch (error) {
        return handleActionError(error, {
            fallbackMessage: "Unable to block the date. Please try again.",
        });
    }
}

export async function unblockDateAction(
    id: string,
): Promise<ActionResult<ResponseBlockedDateDTO>> {
    try {
        const actor = await requireAdmin();
        const parsedId = uuidSchema.safeParse(id);
        if (!parsedId.success) {
            return validationFailure(parsedId.error);
        }
        const removed = await unblockDate(parsedId.data, { actorId: actor.id });
        return { success: true, data: removed };
    } catch (error) {
        return handleActionError(error, {
            fallbackMessage: "Unable to unblock the date. Please try again.",
        });
    }
}
