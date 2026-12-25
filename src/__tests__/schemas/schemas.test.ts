import { describe, expect, it } from "vitest";

import {
  CreateAddonDTO,
  CreateAuditLogDTO,
  CreateBlockedDateDTO,
  CreateCustomerDTO,
  CreatePackageDTO,
  CreatePaymentDTO,
  CreateReservationAddonDTO,
  CreateReservationDTO,
  CreateStaffDTO,
  StaffLoginFieldsDTO,
  ResponseAddonDTO,
  ResponseAuditLogDTO,
  ResponseBlockedDateDTO,
  ResponseCustomerDTO,
  ResponsePackageDTO,
  ResponsePaymentDTO,
  ResponseReservationAddonDTO,
  ResponseReservationDTO,
  ResponseStaffDTO,
  UpdateAddonDTO,
  UpdateAuditLogDTO,
  UpdateCustomerDTO,
  UpdatePackageDTO,
  UpdatePaymentDTO,
  UpdateReservationAddonDTO,
  UpdateReservationDTO,
  UpdateStaffDTO,
} from "@/schemas";

const uuid = "550e8400-e29b-41d4-a716-446655440000";
const otherUuid = "550e8400-e29b-41d4-a716-446655440001";
const timestamp = "2026-12-20T09:00:00Z";

describe("Customer DTOs", () => {
  const validCustomer = {
    fullName: "Juan dela Cruz",
    email: "juan@example.com",
    mobile: "09171234567",
  };

  it("validates create input and rejects generated fields and bad contact data", () => {
    expect(CreateCustomerDTO.safeParse(validCustomer).success).toBe(true);
    expect(
      CreateCustomerDTO.safeParse({ ...validCustomer, id: uuid }).success,
    ).toBe(false);
    expect(
      CreateCustomerDTO.safeParse({ ...validCustomer, email: "not-an-email" })
        .success,
    ).toBe(false);
    expect(
      CreateCustomerDTO.safeParse({ ...validCustomer, mobile: "abc" }).success,
    ).toBe(false);
    expect(
      CreateCustomerDTO.safeParse({
        fullName: validCustomer.fullName,
        email: validCustomer.email,
      }).success,
    ).toBe(true);
  });

  it("supports partial updates without allowing unknown fields", () => {
    expect(UpdateCustomerDTO.safeParse({ fullName: "Juan Cruz" }).success).toBe(
      true,
    );
    expect(UpdateCustomerDTO.safeParse({}).success).toBe(true);
    expect(
      UpdateCustomerDTO.safeParse({ fullName: "Juan", role: "admin" }).success,
    ).toBe(false);
  });

  it("validates API responses", () => {
    expect(
      ResponseCustomerDTO.safeParse({
        id: uuid,
        ...validCustomer,
        createdAt: timestamp,
        updatedAt: timestamp,
      }).success,
    ).toBe(true);
    expect(
      ResponseCustomerDTO.safeParse({
        id: uuid,
        fullName: validCustomer.fullName,
        email: validCustomer.email,
        mobile: null,
        createdAt: timestamp,
        updatedAt: timestamp,
      }).success,
    ).toBe(true);
  });
});

describe("Package DTOs", () => {
  const validPackage = {
    name: "Solo/Duo",
    inclusions: "2 prints, 5 soft copies",
    isQuoteOnly: false,
    price: "500.00",
    maxPax: 2,
    includedPax: 2,
    sessionMin: 15,
    selectionMin: 10,
    overtimeIntervalMin: 15,
    overtimeRate: "150.00",
  };

  it("validates create input and normalizes decimal money without float math", () => {
    expect(CreatePackageDTO.safeParse(validPackage).success).toBe(true);

    const parsed = CreatePackageDTO.parse({
      ...validPackage,
      price: 500,
      overtimeRate: 150.5,
    });
    expect(parsed.price).toBe("500.00");
    expect(parsed.overtimeRate).toBe("150.50");

    expect(
      CreatePackageDTO.safeParse({ ...validPackage, price: "-1" }).success,
    ).toBe(false);
    expect(
      CreatePackageDTO.safeParse({ ...validPackage, price: "500.999" }).success,
    ).toBe(false);
    expect(
      CreatePackageDTO.safeParse({ ...validPackage, price: 500.999 }).success,
    ).toBe(false);
    expect(
      CreatePackageDTO.safeParse({ ...validPackage, price: 0.000001 }).success,
    ).toBe(false);
    expect(
      CreatePackageDTO.safeParse({ ...validPackage, maxPax: 0 }).success,
    ).toBe(false);
    expect(
      CreatePackageDTO.safeParse({ ...validPackage, id: uuid }).success,
    ).toBe(false);
  });

  it("allows quote-only packages without price or duration", () => {
    const { price, sessionMin, ...quoteBase } = validPackage;
    expect(price).toBe("500.00");
    expect(sessionMin).toBe(15);
    expect(
      CreatePackageDTO.safeParse({ ...quoteBase, isQuoteOnly: true }).success,
    ).toBe(true);
    expect(
      CreatePackageDTO.safeParse({
        ...quoteBase,
        isQuoteOnly: true,
        price: null,
        sessionMin: null,
      }).success,
    ).toBe(true);
    expect(
      CreatePackageDTO.safeParse({
        ...quoteBase,
        isQuoteOnly: true,
        price: "500.00",
      }).success,
    ).toBe(false);
    expect(
      CreatePackageDTO.safeParse({
        ...quoteBase,
        isQuoteOnly: true,
        sessionMin: 30,
      }).success,
    ).toBe(false);
    expect(
      CreatePackageDTO.safeParse({ ...quoteBase, isQuoteOnly: false }).success,
    ).toBe(false);
  });

  it("allows partial updates and deactivation", () => {
    expect(UpdatePackageDTO.safeParse({ price: "650.00" }).success).toBe(true);
    expect(UpdatePackageDTO.safeParse({ price: null }).success).toBe(true);
    expect(UpdatePackageDTO.safeParse({ sessionMin: null }).success).toBe(true);
    expect(UpdatePackageDTO.safeParse({ isActive: false }).success).toBe(true);
    expect(UpdatePackageDTO.safeParse({ sessionMin: -1 }).success).toBe(false);
  });

  it("validates fixed and quote-only API responses", () => {
    expect(
      ResponsePackageDTO.safeParse({
        id: uuid,
        ...validPackage,
        isActive: true,
        createdAt: timestamp,
        updatedAt: timestamp,
      }).success,
    ).toBe(true);
    expect(
      ResponsePackageDTO.safeParse({
        id: uuid,
        ...validPackage,
        isQuoteOnly: true,
        price: null,
        sessionMin: null,
        isActive: true,
        createdAt: timestamp,
        updatedAt: timestamp,
      }).success,
    ).toBe(true);
    expect(
      ResponsePackageDTO.safeParse({
        id: uuid,
        ...validPackage,
        isActive: true,
        createdAt: timestamp,
        updatedAt: timestamp,
        price: null,
      }).success,
    ).toBe(false);
  });
});

describe("Addon DTOs", () => {
  const validAddon = {
    name: "Extra Person",
    description: "Includes one additional guest",
    price: "150.00",
    unit: "person",
    allowsQuantity: true,
  };

  it("validates create input and required fields", () => {
    expect(CreateAddonDTO.safeParse(validAddon).success).toBe(true);
    expect(
      CreateAddonDTO.safeParse({ ...validAddon, allowsQuantity: undefined })
        .success,
    ).toBe(false);
    expect(
      CreateAddonDTO.safeParse({ ...validAddon, description: "" }).success,
    ).toBe(false);
    expect(CreateAddonDTO.safeParse({ ...validAddon, id: uuid }).success).toBe(
      false,
    );
  });

  it("supports partial updates", () => {
    expect(UpdateAddonDTO.safeParse({ price: "175.00" }).success).toBe(true);
    expect(UpdateAddonDTO.safeParse({ isActive: false }).success).toBe(true);
    expect(
      UpdateAddonDTO.safeParse({ allowsQuantity: "yes" }).success,
    ).toBe(false);
  });

  it("validates API responses", () => {
    expect(
      ResponseAddonDTO.safeParse({
        id: uuid,
        ...validAddon,
        isActive: true,
        createdAt: timestamp,
        updatedAt: timestamp,
      }).success,
    ).toBe(true);
  });
});

describe("Reservation DTOs", () => {
  const validReservation = {
    customerId: uuid,
    packageId: otherUuid,
    scheduledAt: timestamp,
    pax: 2,
    pets: 0,
    backdrop: "brown",
  };

  it("validates create input and optional occasion", () => {
    expect(CreateReservationDTO.safeParse(validReservation).success).toBe(true);
    expect(
      CreateReservationDTO.safeParse({
        ...validReservation,
        occasion: "Birthday",
      }).success,
    ).toBe(true);
    expect(
      CreateReservationDTO.safeParse({
        ...validReservation,
        occasion: null,
      }).success,
    ).toBe(true);
    expect(
      CreateReservationDTO.safeParse({ ...validReservation, pax: 0 }).success,
    ).toBe(false);
    expect(
      CreateReservationDTO.safeParse({ ...validReservation, pets: -1 }).success,
    ).toBe(false);
    expect(
      CreateReservationDTO.safeParse({
        ...validReservation,
        scheduledAt: "not-a-date",
      }).success,
    ).toBe(false);
  });

  it("excludes server-managed reservation fields from create input", () => {
    for (const key of [
      "id",
      "code",
      "status",
      "packagePrice",
      "sessionMin",
      "overtimeIntervalMin",
      "overtimeRate",
      "startedAt",
      "endedAt",
      "overtimeCharge",
      "createdAt",
      "updatedAt",
    ]) {
      expect(
        CreateReservationDTO.safeParse({
          ...validReservation,
          [key]: "unexpected",
        }).success,
      ).toBe(false);
    }
  });

  it("supports partial updates and validates status transitions' allowed values", () => {
    expect(UpdateReservationDTO.safeParse({ pax: 3 }).success).toBe(true);
    expect(
      UpdateReservationDTO.safeParse({ status: "checked_in" }).success,
    ).toBe(true);
    expect(
      UpdateReservationDTO.safeParse({ status: "approved" }).success,
    ).toBe(false);
    expect(
      UpdateReservationDTO.safeParse({
        code: "NEW-CODE",
      }).success,
    ).toBe(false);
    expect(
      UpdateReservationDTO.safeParse({ packagePrice: "0.00" }).success,
    ).toBe(false);
  });

  it("validates API responses including nullable timer fields", () => {
    expect(
      ResponseReservationDTO.safeParse({
        id: uuid,
        code: "RES-0001",
        ...validReservation,
        occasion: null,
        status: "confirmed",
        packagePrice: "500.00",
        sessionMin: 15,
        overtimeIntervalMin: 15,
        overtimeRate: "150.00",
        startedAt: null,
        endedAt: null,
        overtimeCharge: "0.00",
        createdAt: timestamp,
        updatedAt: timestamp,
      }).success,
    ).toBe(true);
  });
});

describe("Reservation Addon DTOs", () => {
  const validReservationAddon = {
    reservationId: uuid,
    addonId: otherUuid,
    quantity: 1,
  };

  it("validates create input and excludes the server-copied unit price", () => {
    expect(
      CreateReservationAddonDTO.safeParse(validReservationAddon).success,
    ).toBe(true);
    expect(
      CreateReservationAddonDTO.safeParse({
        ...validReservationAddon,
        unitPrice: "100.00",
      }).success,
    ).toBe(false);
    expect(
      CreateReservationAddonDTO.safeParse({
        ...validReservationAddon,
        quantity: 0,
      }).success,
    ).toBe(false);
  });

  it("only allows quantity updates", () => {
    expect(UpdateReservationAddonDTO.safeParse({ quantity: 2 }).success).toBe(
      true,
    );
    expect(
      UpdateReservationAddonDTO.safeParse({ addonId: uuid }).success,
    ).toBe(false);
    expect(
      UpdateReservationAddonDTO.safeParse({ unitPrice: "1.00" }).success,
    ).toBe(false);
  });

  it("validates API responses", () => {
    expect(
      ResponseReservationAddonDTO.safeParse({
        id: uuid,
        ...validReservationAddon,
        unitPrice: "100.00",
        createdAt: timestamp,
        updatedAt: timestamp,
      }).success,
    ).toBe(true);
  });
});

describe("Payment DTOs", () => {
  const validPayment = {
    reservationId: uuid,
    staffId: otherUuid,
    method: "cash",
    amount: "500.00",
    paidAt: timestamp,
  };

  it("validates create input, payment methods, and optional reference", () => {
    expect(CreatePaymentDTO.safeParse(validPayment).success).toBe(true);
    expect(
      CreatePaymentDTO.safeParse({
        ...validPayment,
        method: "qrph",
        referenceNo: "QR-123",
      }).success,
    ).toBe(true);
    expect(
      CreatePaymentDTO.safeParse({ ...validPayment, referenceNo: null }).success,
    ).toBe(true);
    expect(
      CreatePaymentDTO.safeParse({ ...validPayment, method: "gcash" }).success,
    ).toBe(false);
    expect(
      CreatePaymentDTO.safeParse({ ...validPayment, amount: -1 }).success,
    ).toBe(false);
    expect(
      CreatePaymentDTO.safeParse({ ...validPayment, paidAt: "invalid" }).success,
    ).toBe(false);
  });

  it("supports partial updates without changing record ownership", () => {
    expect(UpdatePaymentDTO.safeParse({ amount: "600.00" }).success).toBe(true);
    expect(UpdatePaymentDTO.safeParse({ method: "qrph" }).success).toBe(true);
    expect(
      UpdatePaymentDTO.safeParse({ reservationId: uuid }).success,
    ).toBe(false);
    expect(UpdatePaymentDTO.safeParse({ staffId: uuid }).success).toBe(false);
  });

  it("validates API responses", () => {
    expect(
      ResponsePaymentDTO.safeParse({
        id: uuid,
        ...validPayment,
        referenceNo: null,
        createdAt: timestamp,
        updatedAt: timestamp,
      }).success,
    ).toBe(true);
  });
});

describe("Staff DTOs", () => {
  const validStaff = {
    fullName: "Maria Santos",
    email: "maria@example.com",
    role: "staff",
  };
  const validCreateStaff = {
    ...validStaff,
    password: "maria-password-123",
  };

  it("validates create input and allowed roles", () => {
    expect(CreateStaffDTO.safeParse(validCreateStaff).success).toBe(true);
    expect(
      CreateStaffDTO.safeParse({ ...validCreateStaff, role: "admin" }).success,
    ).toBe(true);
    expect(
      CreateStaffDTO.safeParse({ ...validCreateStaff, role: "owner" }).success,
    ).toBe(false);
    expect(
      CreateStaffDTO.safeParse({ ...validCreateStaff, email: "invalid" })
        .success,
    ).toBe(false);
    expect(
      CreateStaffDTO.safeParse({ ...validCreateStaff, password: "short" })
        .success,
    ).toBe(false);
    expect(
      CreateStaffDTO.safeParse({ ...validCreateStaff, id: uuid }).success,
    ).toBe(false);
  });

  it("supports partial updates and deactivation without accepting passwords", () => {
    expect(UpdateStaffDTO.safeParse({ isActive: false }).success).toBe(true);
    expect(UpdateStaffDTO.safeParse({ role: "admin" }).success).toBe(true);
    expect(UpdateStaffDTO.safeParse({ role: "customer" }).success).toBe(false);
    expect(
      UpdateStaffDTO.safeParse({ password: "maria-password-123" }).success,
    ).toBe(false);
  });

  it("validates API responses without exposing credentials", () => {
    expect(
      ResponseStaffDTO.safeParse({
        id: uuid,
        ...validStaff,
        isActive: true,
        createdAt: timestamp,
        updatedAt: timestamp,
      }).success,
    ).toBe(true);
  });

  it("validates login input with a non-empty password", () => {
    expect(
      StaffLoginFieldsDTO.safeParse({
        email: "maria@example.com",
        password: "short",
      }).success,
    ).toBe(true);
    expect(
      StaffLoginFieldsDTO.safeParse({
        email: "maria@example.com",
        password: "",
      }).success,
    ).toBe(false);
  });
});

describe("Audit Log DTOs", () => {
  it("validates create input with nullable actor and record fields", () => {
    expect(
      CreateAuditLogDTO.safeParse({
        action: "login_failed",
        tableName: "staff",
        staffId: null,
        recordId: null,
      }).success,
    ).toBe(true);
    expect(
      CreateAuditLogDTO.safeParse({
        staffId: uuid,
        action: "update",
        tableName: "reservations",
        recordId: otherUuid,
        oldValues: { status: "confirmed" },
        newValues: { status: "checked_in" },
        ipAddress: "127.0.0.1",
      }).success,
    ).toBe(true);
    expect(
      CreateAuditLogDTO.safeParse({
        action: "delete",
        tableName: "reservations",
      }).success,
    ).toBe(false);
    expect(
      CreateAuditLogDTO.safeParse({
        id: uuid,
        action: "create",
        tableName: "reservations",
      }).success,
    ).toBe(false);
  });

  it("keeps audit logs append-only", () => {
    expect(UpdateAuditLogDTO.safeParse({}).success).toBe(true);
    expect(UpdateAuditLogDTO.safeParse({ action: "update" }).success).toBe(
      false,
    );
    expect(
      UpdateAuditLogDTO.safeParse({ newValues: { status: "cancelled" } }).success,
    ).toBe(false);
  });

  it("validates API responses", () => {
    expect(
      ResponseAuditLogDTO.safeParse({
        id: uuid,
        staffId: null,
        action: "create",
        tableName: "reservations",
        recordId: uuid,
        oldValues: null,
        newValues: { status: "confirmed" },
        ipAddress: null,
        createdAt: timestamp,
      }).success,
    ).toBe(true);
  });
});

describe("Package included pax", () => {
  const fixedPackage = {
    name: "Squad",
    inclusions: "4 pax included",
    isQuoteOnly: false,
    price: "1000.00",
    maxPax: 8,
    sessionMin: 30,
    selectionMin: 20,
    overtimeIntervalMin: 15,
    overtimeRate: "150.00",
  };

  it("is optional on create and must be at least 1", () => {
    expect(CreatePackageDTO.safeParse(fixedPackage).success).toBe(true);
    expect(
      CreatePackageDTO.safeParse({ ...fixedPackage, includedPax: 4 }).success,
    ).toBe(true);
    expect(
      CreatePackageDTO.safeParse({ ...fixedPackage, includedPax: 0 }).success,
    ).toBe(false);
  });

  it("cannot be more than the max pax", () => {
    const result = CreatePackageDTO.safeParse({
      ...fixedPackage,
      maxPax: 2,
      includedPax: 4,
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["includedPax"]);
  });

  it("is required on package responses", () => {
    const response = {
      ...fixedPackage,
      id: "550e8400-e29b-41d4-a716-446655440000",
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    expect(ResponsePackageDTO.safeParse(response).success).toBe(false);
    expect(
      ResponsePackageDTO.safeParse({ ...response, includedPax: 4 }).success,
    ).toBe(true);
  });
});

describe("Blocked date DTO", () => {
  const blockedDate = {
    id: "550e8400-e29b-41d4-a716-446655440000",
    date: "2026-12-25",
    reason: "Christmas Day",
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  it("accepts a calendar date with a reason", () => {
    expect(ResponseBlockedDateDTO.safeParse(blockedDate).success).toBe(true);
  });

  it("accepts only a date and a trimmed reason as input", () => {
    expect(
      CreateBlockedDateDTO.parse({ date: "2026-12-25", reason: " Holiday " }),
    ).toEqual({ date: "2026-12-25", reason: "Holiday" });
    for (const input of [
      { date: "", reason: "Holiday" },
      { date: "2026-12-25", reason: " " },
      { date: "2026-12-25", reason: "x".repeat(101) },
      { date: "2026-12-25", reason: "Holiday", id: uuid },
    ]) {
      expect(CreateBlockedDateDTO.safeParse(input).success).toBe(false);
    }
  });

  it("rejects malformed dates and an empty reason", () => {
    expect(
      ResponseBlockedDateDTO.safeParse({ ...blockedDate, date: "2026-02-30" })
        .success,
    ).toBe(false);
    expect(
      ResponseBlockedDateDTO.safeParse({ ...blockedDate, date: "25/12/2026" })
        .success,
    ).toBe(false);
    expect(
      ResponseBlockedDateDTO.safeParse({ ...blockedDate, reason: " " })
        .success,
    ).toBe(false);
  });
});
