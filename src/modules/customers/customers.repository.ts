import "server-only";

import { asc, eq } from "drizzle-orm";

import { getDb } from "@/db";
import { customers } from "@/db/schemas";
import {
    CreateCustomerDTO,
    ResponseCustomerDTO,
    UpdateCustomerDTO,
    phoneSchema,
    uuidSchema,
} from "@/schemas";
import { insertAuditLogRepo } from "../audit-log/audit-log.repository";

export type CustomerMutationContext = {
    actorId: string | null;
    ipAddress?: string | null;
};

const defaultMutationContext: CustomerMutationContext = { actorId: null };

function parseCustomerRecord(row: unknown): ResponseCustomerDTO {
    return ResponseCustomerDTO.parse(row);
}

function toAuditValues(row: ResponseCustomerDTO): Record<string, unknown> {
    return {
        id: row.id,
        fullName: row.fullName,
        email: row.email,
        mobile: row.mobile,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
    };
}

export async function insertCustomerRepo(
    customer: CreateCustomerDTO,
    context: CustomerMutationContext = defaultMutationContext,
): Promise<ResponseCustomerDTO> {
    const input = CreateCustomerDTO.parse(customer);
    const db = getDb();

    return db.transaction(async (tx) => {
        const [row] = await tx.insert(customers).values(input).returning();
        const customerRow = parseCustomerRecord(row);

        await insertAuditLogRepo(
            {
                staffId: context.actorId,
                action: "create",
                tableName: "customers",
                recordId: customerRow.id,
                oldValues: null,
                newValues: toAuditValues(customerRow),
                ipAddress: context.ipAddress ?? null,
            },
            tx,
        );

        return customerRow;
    });
}

export async function getAllCustomersRepo(
    limit?: number,
    offset?: number,
): Promise<ResponseCustomerDTO[]> {
    const db = getDb();
    let rows: ResponseCustomerDTO[];

    if (limit !== undefined) {
        rows = await db
            .select()
            .from(customers)
            .orderBy(asc(customers.fullName))
            .limit(limit)
            .offset(offset ?? 0);
    } else {
        rows = await db
            .select()
            .from(customers)
            .orderBy(asc(customers.fullName));
    }

    return rows.map(parseCustomerRecord);
}

export async function getCustomerByIdRepo(
    id: string,
): Promise<ResponseCustomerDTO | null> {
    const customerId = uuidSchema.parse(id);
    const db = getDb();
    const [found] = await db
        .select()
        .from(customers)
        .where(eq(customers.id, customerId))
        .limit(1);

    return found ? parseCustomerRecord(found) : null;
}

export async function getCustomerByMobileRepo(
    mobile: string,
): Promise<ResponseCustomerDTO | null> {
    const normalizedMobile = phoneSchema.parse(mobile);
    const db = getDb();
    const [found] = await db
        .select()
        .from(customers)
        .where(eq(customers.mobile, normalizedMobile))
        .limit(1);

    return found ? parseCustomerRecord(found) : null;
}

export async function updateCustomerRepo(
    id: string,
    customer: UpdateCustomerDTO,
    context: CustomerMutationContext = defaultMutationContext,
): Promise<ResponseCustomerDTO | null> {
    const customerId = uuidSchema.parse(id);
    const input = UpdateCustomerDTO.parse(customer);
    const db = getDb();

    return db.transaction(async (tx) => {
        const [existingRow] = await tx
            .select()
            .from(customers)
            .where(eq(customers.id, customerId))
            .limit(1);

        if (!existingRow) {
            return null;
        }

        const existing = parseCustomerRecord(existingRow);
        const [updatedRow] = await tx
            .update(customers)
            .set({ ...input, updatedAt: new Date() })
            .where(eq(customers.id, customerId))
            .returning();

        if (!updatedRow) {
            return null;
        }

        const updated = parseCustomerRecord(updatedRow);

        await insertAuditLogRepo(
            {
                staffId: context.actorId,
                action: "update",
                tableName: "customers",
                recordId: updated.id,
                oldValues: toAuditValues(existing),
                newValues: toAuditValues(updated),
                ipAddress: context.ipAddress ?? null,
            },
            tx,
        );

        return updated;
    });
}
