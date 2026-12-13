import { describe, expect, it } from "vitest";
import {
  OH_MEDIA_ADDONS,
  OH_MEDIA_PACKAGES,
  STUDIO_CONFIG,
  acceptedPaymentMethodSchema,
  calculateBookingEstimate,
  classifyKids,
  validateBackdropChoice,
} from "@/db/oh-media-data";

const byName = (name: string) => {
  const pkg = OH_MEDIA_PACKAGES.find((p) => p.name === name);
  if (!pkg) throw new Error(`Missing package ${name}`);
  return pkg;
};

const noExtras = {
  extraPaxCount: 0,
  kidAges: [],
  petsCount: 0,
  extraPrintsCount: 0,
  allRawSoftCopies: false,
  advanceEditsCount: 0,
  usbCount: 0,
};

describe("Packages match the service guide", () => {
  it("Solo/Duo: ₱500, 15 min, 2 pax, 1 full + 1 grid print, 5 soft copies, 1 backdrop, 10 min selection", () => {
    expect(byName("Solo/Duo")).toMatchObject({
      priceCents: 50000,
      durationMinutes: 15,
      basePax: 2,
      fullLayoutPrints: 1,
      gridLayoutPrints: 1,
      includedPrints: 2,
      includedSoftCopies: 5,
      maxBackdrops: 1,
      selectionMinutes: 10,
      requiresQuote: false,
    });
  });

  it("Squad: ₱1,000, 30 min, 4 pax, 2 full + 2 grid prints, 10 soft copies, unlimited backdrops, 20 min selection", () => {
    expect(byName("Squad")).toMatchObject({
      priceCents: 100000,
      durationMinutes: 30,
      basePax: 4,
      fullLayoutPrints: 2,
      gridLayoutPrints: 2,
      includedPrints: 4,
      includedSoftCopies: 10,
      maxBackdrops: null,
      selectionMinutes: 20,
      requiresQuote: false,
    });
  });

  it("Custom Package is quote only, with no fixed price or duration", () => {
    expect(byName("Custom Package")).toMatchObject({
      priceCents: null,
      durationMinutes: null,
      selectionMinutes: null,
      requiresQuote: true,
    });
  });

  it("every package's prints add up to its full and grid layouts", () => {
    for (const pkg of OH_MEDIA_PACKAGES) {
      expect(pkg.fullLayoutPrints + pkg.gridLayoutPrints).toBe(pkg.includedPrints);
    }
  });

  it("add-on rates match the guide", () => {
    expect(OH_MEDIA_ADDONS.extra_person.unitPriceCents).toBe(15000);
    expect(OH_MEDIA_ADDONS.extra_kid.unitPriceCents).toBe(10000);
    expect(OH_MEDIA_ADDONS.extra_pet.unitPriceCents).toBe(10000);
    expect(OH_MEDIA_ADDONS.extra_print.unitPriceCents).toBe(4000);
    expect(OH_MEDIA_ADDONS.raw_soft_copies.unitPriceCents).toBe(25000);
    expect(OH_MEDIA_ADDONS.advance_edit.unitPriceCents).toBe(10000);
    expect(OH_MEDIA_ADDONS.usb.unitPriceCents).toBe(25000);
  });

  it("studio rules match the guide", () => {
    expect(STUDIO_CONFIG.operatingHours).toEqual({ openTime: "08:00", closeTime: "18:00" });
    expect(STUDIO_CONFIG.backdropColors).toEqual(["brown", "white", "black", "gray"]);
    expect(STUDIO_CONFIG.gracePeriodMinutes).toBe(10);
    expect(STUDIO_CONFIG.advanceNoticeWorkingDays).toBe(3);
    expect(STUDIO_CONFIG.softCopyDeliveryHours).toBe(24);
    expect(STUDIO_CONFIG.advanceEditDeliveryWorkingDays).toBe(3);
  });
});

describe("Accepted payment methods", () => {
  it("accepts cash and the supported e-wallets", () => {
    for (const method of ["cash", "gcash", "maya", "gotyme", "other"]) {
      expect(acceptedPaymentMethodSchema.safeParse(method).success).toBe(true);
    }
  });

  it("rejects card and bank transfer", () => {
    expect(acceptedPaymentMethodSchema.safeParse("card").success).toBe(false);
    expect(acceptedPaymentMethodSchema.safeParse("bank_transfer").success).toBe(false);
  });
});

describe("classifyKids", () => {
  it("makes kids 5 and below free and bills ages 6 to 12", () => {
    expect(classifyKids([2, 5, 6, 12])).toEqual({ freeKids: 2, billableKids: 2 });
  });

  it("rejects ages above 12 and invalid ages", () => {
    expect(() => classifyKids([13])).toThrow(RangeError);
    expect(() => classifyKids([-1])).toThrow(RangeError);
    expect(() => classifyKids([4.5])).toThrow(RangeError);
  });
});

describe("validateBackdropChoice", () => {
  const solo = byName("Solo/Duo");
  const squad = byName("Squad");

  it("allows one color for Solo/Duo", () => {
    expect(validateBackdropChoice(solo, ["white"])).toBeNull();
  });

  it("refuses a second color for Solo/Duo", () => {
    expect(validateBackdropChoice(solo, ["white", "black"])).not.toBeNull();
  });

  it("allows every color for Squad", () => {
    expect(validateBackdropChoice(squad, ["brown", "white", "black", "gray"])).toBeNull();
  });

  it("refuses unknown, repeated, or missing colors", () => {
    expect(validateBackdropChoice(squad, ["pink"])).not.toBeNull();
    expect(validateBackdropChoice(squad, ["gray", "gray"])).not.toBeNull();
    expect(validateBackdropChoice(squad, [])).not.toBeNull();
  });
});

describe("calculateBookingEstimate", () => {
  it("charges only the package with no extras", () => {
    const result = calculateBookingEstimate({ pkg: byName("Solo/Duo"), ...noExtras });
    expect(result.subtotalCents).toBe(50000);
    expect(result.totalPrints).toBe(2);
  });

  it("adds one complimentary print per extra person", () => {
    const result = calculateBookingEstimate({
      pkg: byName("Squad"),
      ...noExtras,
      extraPaxCount: 2,
      extraPrintsCount: 1,
    });
    expect(result.subtotalCents).toBe(100000 + 2 * 15000 + 4000);
    expect(result.totalPrints).toBe(4 + 2 + 1);
  });

  it("charges only kids aged 6 to 12 and pets after the first 2", () => {
    const result = calculateBookingEstimate({
      pkg: byName("Solo/Duo"),
      ...noExtras,
      kidAges: [3, 5, 8],
      petsCount: 3,
    });
    expect(result.subtotalCents).toBe(50000 + 10000 + 10000);
  });

  it("refuses to price the quote-only Custom Package", () => {
    expect(() =>
      calculateBookingEstimate({ pkg: byName("Custom Package"), ...noExtras }),
    ).toThrow();
  });
});
