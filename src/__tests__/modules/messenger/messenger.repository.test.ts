import { beforeEach, describe, expect, it, vi } from "vitest";

const dbMocks = vi.hoisted(() => ({
    insert: vi.fn(),
}));

vi.mock("@/db", () => ({
    getDb: () => ({ insert: dbMocks.insert }),
}));

import { upsertMessengerContactRepo } from "@/modules/messenger/messenger.repository";

const now = new Date("2026-12-18T04:00:00.000Z");
const contact = {
    id: "11111111-1111-4111-8111-111111111111",
    psid: "12345",
    displayName: "Ana Reyes",
    customerId: null,
};

function insertChain(returned: unknown[]) {
    const returning = vi.fn().mockResolvedValue(returned);
    const onConflictDoUpdate = vi.fn(() => ({ returning }));
    const values = vi.fn(() => ({ onConflictDoUpdate }));
    return {
        insert: vi.fn(() => ({ values })),
        values,
        onConflictDoUpdate,
    };
}

describe("Messenger repository", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("upserts one contact per PSID and keeps an existing display name when none is sent", async () => {
        const chain = insertChain([contact]);
        dbMocks.insert.mockReturnValueOnce(chain.insert());

        const result = await upsertMessengerContactRepo({
            psid: "12345",
            displayName: null,
            now,
        });

        expect(result).toEqual(contact);
        expect(chain.values).toHaveBeenCalledWith(
            expect.objectContaining({ psid: "12345", displayName: null }),
        );
        const update = (
            chain.onConflictDoUpdate.mock.calls as unknown as [
                [{ set: { updatedAt: Date; displayName: unknown } }],
            ]
        )[0][0];
        expect(update.set.updatedAt).toEqual(now);
        expect(update.set.displayName).toBeDefined();
    });

    it("fails when the database does not return the saved row", async () => {
        const chain = insertChain([]);
        dbMocks.insert.mockReturnValueOnce(chain.insert());

        await expect(
            upsertMessengerContactRepo({
                psid: "12345",
                displayName: "Ana",
                now,
            }),
        ).rejects.toThrow("Could not save the Messenger contact.");
    });
});
