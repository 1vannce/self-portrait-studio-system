/**
 * OH MEDIA Studio Configuration & Seed Data
 * Brand: OH MEDIA
 * Tagline: "Timeless memories begin here."
 *
 * Source: OH MEDIA Studio Service Guide & Operating Guidelines (client,
 * November 2026). Keep this file in step with that guide.
 */

import { z } from "zod";

export const BACKDROP_COLORS = ["brown", "white", "black", "gray"] as const;
export type BackdropColor = (typeof BACKDROP_COLORS)[number];

/** Payment methods the studio accepts. "other" means another supported e-wallet. */
export const ACCEPTED_PAYMENT_METHODS = [
  "cash",
  "gcash",
  "maya",
  "gotyme",
  "other",
] as const;
export type AcceptedPaymentMethod = (typeof ACCEPTED_PAYMENT_METHODS)[number];

/**
 * Use this for payment input. The payment_method enum still has "card" and
 * "bank_transfer" from the first schema, but the studio does not accept them.
 */
export const acceptedPaymentMethodSchema = z.enum(ACCEPTED_PAYMENT_METHODS);

export const STUDIO_CONFIG = {
  name: "OH MEDIA",
  tagline: "Timeless memories begin here.",
  /** Open every day, Monday to Sunday. Times are studio local time (Asia/Manila). */
  operatingHours: { openTime: "08:00", closeTime: "18:00" },
  backdropColors: BACKDROP_COLORS,
  acceptedPaymentMethods: ACCEPTED_PAYMENT_METHODS,
  gracePeriodMinutes: 10,
  /** Notice given less than this many working days before the slot is short notice. */
  advanceNoticeWorkingDays: 3,
  maxFrameCapacity: 8,
  softCopyDeliveryHours: 24,
  advanceEditDeliveryWorkingDays: 3,
  freeKidMaxAge: 5,
  extraKidMinAge: 6,
  extraKidMaxAge: 12,
  freePetCount: 2,
  paymentPolicy:
    "Cash and e-wallets via GCash, Maya, GoTyme, and other supported platforms. Payment is collected after the session.",
  latePolicy:
    "A 10-minute grace period applies. Guests more than 10 minutes late may lose their reserved slot and will be accommodated based on the next available slot.",
  noShowPolicy:
    "Unannounced absences are logged as a no-show. Rescheduling is subject to slot availability. If notice is given less than 3 working days before the slot, full advance payment is required to book future slots.",
  extensionPolicy:
    "To extend a session, reserve two consecutive (back-to-back) slots when booking.",
  photoOrientation: "Portrait orientation only",
  cameraControl: "Client uses a private remote clicker (No in-house photographer)",
  outfitPolicy:
    "Outfit changes are allowed within the reserved shoot time. The studio timer does not pause during changes.",
  propsPolicy:
    "Clients may bring personal props such as balloons, flowers, and celebration signage.",
} as const;

export type StudioPackage = {
  name: string;
  description: string;
  /** null for a quote-only package (Custom). */
  durationMinutes: number | null;
  /** null for a quote-only package (Custom). */
  priceCents: number | null;
  requiresQuote: boolean;
  /** People included in the price. Extra people use the extra_person add-on. */
  basePax: number;
  /** Most people allowed in the session, including extra people. */
  maxPax: number;
  includedPrints: number;
  fullLayoutPrints: number;
  gridLayoutPrints: number;
  includedSoftCopies: number;
  /** null means unlimited backdrop colors. */
  maxBackdrops: number | null;
  /** null for a quote-only package (Custom). */
  selectionMinutes: number | null;
};

export const OH_MEDIA_PACKAGES: StudioPackage[] = [
  {
    name: "Solo/Duo",
    description: "For solo stars, sweet duos, and everything in between.",
    durationMinutes: 15,
    priceCents: 50000, // ₱500.00
    requiresQuote: false,
    basePax: 2,
    maxPax: STUDIO_CONFIG.maxFrameCapacity,
    includedPrints: 2,
    fullLayoutPrints: 1,
    gridLayoutPrints: 1,
    includedSoftCopies: 5,
    maxBackdrops: 1,
    selectionMinutes: 10,
  },
  {
    name: "Squad",
    description: "Your favorite people, your best angles, one fun session.",
    durationMinutes: 30,
    priceCents: 100000, // ₱1,000.00
    requiresQuote: false,
    basePax: 4,
    maxPax: STUDIO_CONFIG.maxFrameCapacity,
    includedPrints: 4,
    fullLayoutPrints: 2,
    gridLayoutPrints: 2,
    includedSoftCopies: 10,
    maxBackdrops: null,
    selectionMinutes: 20,
  },
  {
    // Inquire for quotation: group size, time, prints, soft copies and the
    // selection window are agreed per client, so none are fixed here.
    name: "Custom Package",
    description: "Customize your session exactly the way you want it.",
    durationMinutes: null,
    priceCents: null,
    requiresQuote: true,
    basePax: 1,
    maxPax: STUDIO_CONFIG.maxFrameCapacity,
    includedPrints: 0,
    fullLayoutPrints: 0,
    gridLayoutPrints: 0,
    includedSoftCopies: 0,
    maxBackdrops: null,
    selectionMinutes: null,
  },
];

export type AddonDefinition = {
  type:
    | "extra_person"
    | "extra_kid"
    | "extra_pet"
    | "extra_print"
    | "raw_soft_copies"
    | "advance_edit"
    | "usb";
  label: string;
  description: string;
  unitPriceCents: number;
  freeCount?: number;
  unitLabel?: string;
};

export const OH_MEDIA_ADDONS: Record<AddonDefinition["type"], AddonDefinition> = {
  extra_person: {
    type: "extra_person",
    label: "Extra Person",
    description: "Includes +1 complimentary photo print",
    unitPriceCents: 15000, // ₱150
    unitLabel: "person",
  },
  extra_kid: {
    type: "extra_kid",
    label: "Extra Kid (Ages 6–12)",
    description: "Ages 6 to 12 years old (5 years old & below are FREE)",
    unitPriceCents: 10000, // ₱100
    unitLabel: "kid",
  },
  extra_pet: {
    type: "extra_pet",
    label: "Extra Pet",
    description: "First 2 pets are FREE (must be potty-trained / wear diapers)",
    unitPriceCents: 10000, // ₱100
    freeCount: STUDIO_CONFIG.freePetCount,
    unitLabel: "pet",
  },
  extra_print: {
    type: "extra_print",
    label: "Extra Photo Print",
    description: "One additional photo print",
    unitPriceCents: 4000, // ₱40
    unitLabel: "print",
  },
  raw_soft_copies: {
    type: "raw_soft_copies",
    label: "All Session Raw Soft Copies",
    description: "Complete set of unedited / raw digital files from your session",
    unitPriceCents: 25000, // ₱250
    unitLabel: "session",
  },
  advance_edit: {
    type: "advance_edit",
    label: "Advance Photo Edit",
    description: "Delivered within 3 working days via email",
    unitPriceCents: 10000, // ₱100 per photo
    unitLabel: "photo",
  },
  usb: {
    type: "usb",
    label: "Physical Flash Drive (USB)",
    description: "On-site physical storage delivery",
    unitPriceCents: 25000, // ₱250
    unitLabel: "unit",
  },
};

// ---------------------------------------------------------------------------
// Kids and pets
// ---------------------------------------------------------------------------

/**
 * Splits kids by age. Ages 5 and below are free, ages 6 to 12 are billed as
 * extra kids. Anyone 13 or older is not a kid and must be counted as a person.
 */
export function classifyKids(kidAges: number[]): {
  freeKids: number;
  billableKids: number;
} {
  let freeKids = 0;
  let billableKids = 0;

  for (const age of kidAges) {
    if (!Number.isInteger(age) || age < 0) {
      throw new RangeError(`Invalid kid age: ${age}`);
    }
    if (age > STUDIO_CONFIG.extraKidMaxAge) {
      throw new RangeError(
        `Age ${age} is above ${STUDIO_CONFIG.extraKidMaxAge}; count them as a person, not a kid.`,
      );
    }
    if (age <= STUDIO_CONFIG.freeKidMaxAge) {
      freeKids += 1;
    } else {
      billableKids += 1;
    }
  }

  return { freeKids, billableKids };
}

// ---------------------------------------------------------------------------
// Backdrops
// ---------------------------------------------------------------------------

/** Returns an error message, or null when the backdrop choice fits the package. */
export function validateBackdropChoice(
  pkg: Pick<StudioPackage, "maxBackdrops">,
  colors: readonly string[],
): string | null {
  if (colors.length === 0) {
    return "Pick at least one backdrop color.";
  }
  const unknown = colors.filter(
    (color) => !BACKDROP_COLORS.includes(color as BackdropColor),
  );
  if (unknown.length > 0) {
    return `Unknown backdrop color: ${unknown.join(", ")}.`;
  }
  if (new Set(colors).size !== colors.length) {
    return "Each backdrop color can be picked once.";
  }
  if (pkg.maxBackdrops !== null && colors.length > pkg.maxBackdrops) {
    return `This package includes ${pkg.maxBackdrops} backdrop color${pkg.maxBackdrops === 1 ? "" : "s"}.`;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Pricing
// ---------------------------------------------------------------------------

/**
 * Calculates the booking estimate based on OH MEDIA pricing logic.
 * Quote-only packages (Custom) have no fixed price and cannot be estimated.
 */
export function calculateBookingEstimate(params: {
  pkg: Pick<StudioPackage, "priceCents" | "includedPrints" | "requiresQuote">;
  extraPaxCount: number;
  kidAges: number[];
  petsCount: number; // total pets, including the free ones
  extraPrintsCount: number;
  allRawSoftCopies: boolean;
  advanceEditsCount: number;
  usbCount: number;
}): {
  subtotalCents: number;
  totalPrints: number;
  breakdown: Array<{ label: string; amountCents: number }>;
} {
  const { pkg } = params;
  if (pkg.requiresQuote || pkg.priceCents === null) {
    throw new Error("Custom packages are priced by quotation.");
  }

  const breakdown: Array<{ label: string; amountCents: number }> = [
    { label: "Studio Package", amountCents: pkg.priceCents },
  ];

  let subtotal = pkg.priceCents;
  // Each extra person comes with one complimentary print.
  const totalPrints =
    pkg.includedPrints + params.extraPaxCount + params.extraPrintsCount;

  if (params.extraPaxCount > 0) {
    const cost = params.extraPaxCount * OH_MEDIA_ADDONS.extra_person.unitPriceCents;
    subtotal += cost;
    breakdown.push({
      label: `Extra Person (${params.extraPaxCount}x, +${params.extraPaxCount} print${params.extraPaxCount === 1 ? "" : "s"})`,
      amountCents: cost,
    });
  }

  const { billableKids } = classifyKids(params.kidAges);
  if (billableKids > 0) {
    const cost = billableKids * OH_MEDIA_ADDONS.extra_kid.unitPriceCents;
    subtotal += cost;
    breakdown.push({
      label: `Extra Kid (${billableKids}x)`,
      amountCents: cost,
    });
  }

  const billablePets = Math.max(0, params.petsCount - STUDIO_CONFIG.freePetCount);
  if (billablePets > 0) {
    const cost = billablePets * OH_MEDIA_ADDONS.extra_pet.unitPriceCents;
    subtotal += cost;
    breakdown.push({
      label: `Extra Pets (${billablePets} billable)`,
      amountCents: cost,
    });
  }

  if (params.extraPrintsCount > 0) {
    const cost = params.extraPrintsCount * OH_MEDIA_ADDONS.extra_print.unitPriceCents;
    subtotal += cost;
    breakdown.push({
      label: `Extra Photo Prints (${params.extraPrintsCount}x)`,
      amountCents: cost,
    });
  }

  if (params.allRawSoftCopies) {
    const cost = OH_MEDIA_ADDONS.raw_soft_copies.unitPriceCents;
    subtotal += cost;
    breakdown.push({
      label: "All Session Raw Soft Copies",
      amountCents: cost,
    });
  }

  if (params.advanceEditsCount > 0) {
    const cost = params.advanceEditsCount * OH_MEDIA_ADDONS.advance_edit.unitPriceCents;
    subtotal += cost;
    breakdown.push({
      label: `Advance Photo Edit (${params.advanceEditsCount}x)`,
      amountCents: cost,
    });
  }

  if (params.usbCount > 0) {
    const cost = params.usbCount * OH_MEDIA_ADDONS.usb.unitPriceCents;
    subtotal += cost;
    breakdown.push({
      label: `Flash Drive (USB) (${params.usbCount}x)`,
      amountCents: cost,
    });
  }

  return { subtotalCents: subtotal, totalPrints, breakdown };
}
