import { describe, expect, it } from "vitest";

import {
  CreateAddonDTO,
  CreateCustomerDTO,
  CreatePackageDTO,
  CreatePaymentDTO,
  CreateReservationDTO,
  UpdateAuditLogDTO,
  UpdateCustomerDTO,
  UpdateReservationDTO,
} from "@/schemas";

function messages(result: { success: boolean; error?: { issues: { message: string }[] } }) {
  return result.success ? [] : (result.error?.issues.map((issue) => issue.message) ?? []);
}

describe("User-friendly validation messages", () => {
  it("uses clear messages for missing or malformed customer fields", () => {
    expect(messages(CreateCustomerDTO.safeParse({}))).toEqual([
      "Enter a name.",
      "Enter a valid email address.",
      "Enter a mobile number.",
    ]);
    expect(
      messages(
        CreateCustomerDTO.safeParse({
          fullName: "Juan dela Cruz",
          email: "not-an-email",
          mobile: "call-me",
        }),
      ),
    ).toEqual([
      "Enter a valid email address.",
      "Enter a valid mobile number using digits, spaces, +, -, or parentheses.",
    ]);
  });

  it("explains rejected fields instead of leaking schema internals", () => {
    expect(
      messages(
        CreateCustomerDTO.safeParse({
          fullName: "Juan dela Cruz",
          email: "juan@example.com",
          mobile: "09171234567",
          id: "550e8400-e29b-41d4-a716-446655440000",
        }),
      ),
    ).toEqual(["Provide customer details using only the supported fields."]);

    expect(
      messages(
        UpdateCustomerDTO.safeParse({
          fullName: "Juan Cruz",
          role: "admin",
        }),
      ),
    ).toEqual(["Only editable customer details can be updated."]);
  });

  it("uses readable numeric, money, date, and enum messages", () => {
    expect(
      messages(
        CreatePackageDTO.safeParse({
          name: "Solo/Duo",
          inclusions: "2 prints",
          isQuoteOnly: false,
          price: "-500",
          maxPax: 0,
          sessionMin: 15,
          selectionMin: 10,
          overtimeIntervalMin: 15,
          overtimeRate: "1.234",
        }),
      ),
    ).toEqual([
      "Enter a non-negative amount with up to 2 decimal places.",
      "Maximum guests must be at least 1.",
      "Enter a non-negative amount with up to 2 decimal places.",
    ]);

    expect(
      messages(
        UpdateReservationDTO.safeParse({
          scheduledAt: "not-a-date",
          status: "approved",
          pax: 0,
        }),
      ),
    ).toEqual([
      "Enter a valid date and time.",
      "Number of guests must be at least 1.",
      "Select a valid reservation status.",
    ]);

    expect(
      messages(
        CreatePaymentDTO.safeParse({
          reservationId: "not-a-uuid",
          staffId: "not-a-uuid",
          method: "gcash",
          amount: 100,
          paidAt: "2026-12-20T10:00:00Z",
        }),
      ),
    ).toEqual([
      "Select a valid record.",
      "Select a valid record.",
      "Select a valid payment method (cash or QRPH).",
    ]);
  });

  it("explains add-on and append-only audit log restrictions", () => {
    expect(
      messages(
        CreateAddonDTO.safeParse({
          name: "Extra Print",
          description: "One print",
          price: "40",
          unit: "pc",
          allowsQuantity: "yes",
        }),
      ),
    ).toEqual(["Allows quantity must be true or false."]);

    expect(
      messages(UpdateAuditLogDTO.safeParse({ action: "update" })),
    ).toEqual(["Audit logs are append-only and cannot be modified."]);
  });

  it("does not emit default developer-oriented Zod messages", () => {
    const failures = [
      CreateCustomerDTO.safeParse({}),
      CreateCustomerDTO.safeParse({ fullName: 1, email: 2, mobile: 3 }),
      CreatePackageDTO.safeParse({}),
      CreateReservationDTO.safeParse({}),
      CreatePaymentDTO.safeParse({}),
      CreateAddonDTO.safeParse({
        name: "A",
        description: "B",
        price: {},
        unit: [],
        allowsQuantity: null,
      }),
      UpdateCustomerDTO.safeParse({ id: "x" }),
    ];

    const allMessages = failures.flatMap(messages);
    expect(allMessages.length).toBeGreaterThan(0);
    for (const message of allMessages) {
      expect(message).not.toMatch(
        /Invalid input|Invalid option|Unrecognized key|expected .* received/i,
      );
    }
  });
});
