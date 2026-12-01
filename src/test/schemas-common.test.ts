import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  CoordinatePairSchema,
  GoogleMapsUrlSchema,
  OptionalLocalPhoneSchema,
  parseWithSchema,
  SafeHttpUrlSchema,
  SlugSchema,
  UuidSchema,
  WhatsappUrlSchema,
  WorkshopAreaSchema,
} from "@/lib/schemas/common";

describe("parseWithSchema", () => {
  const SampleSchema = z.object({
    title: z.string().trim().min(3, "Judul minimal 3 karakter."),
    count: z.number().int("Harus bilangan bulat."),
  });

  it("returns ok: true with parsed data when input is valid", () => {
    const result = parseWithSchema(SampleSchema, { title: "  Servis Berkala  ", count: 2 });
    expect(result).toEqual({
      ok: true,
      data: { title: "Servis Berkala", count: 2 },
    });
  });

  it("returns ok: false with first message and fieldErrors map when input is invalid", () => {
    const result = parseWithSchema(SampleSchema, { title: "A", count: 1.5 });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.message).toBe("Judul minimal 3 karakter.");
      expect(result.fieldErrors).toEqual({
        title: "Judul minimal 3 karakter.",
        count: "Harus bilangan bulat.",
      });
    }
  });

  it("maps root-level errors to _root key", () => {
    const RootSchema = z.string().min(2, "Minimal 2 karakter.");
    const result = parseWithSchema(RootSchema, "x");
    expect(result).toEqual({
      ok: false,
      message: "Minimal 2 karakter.",
      fieldErrors: { _root: "Minimal 2 karakter." },
    });
  });
});

describe("UuidSchema", () => {
  it("accepts and trims valid UUIDs", () => {
    expect(UuidSchema.parse("  550e8400-e29b-41d4-a716-446655440000  ")).toBe(
      "550e8400-e29b-41d4-a716-446655440000",
    );
  });

  it("rejects non-UUID strings", () => {
    expect(UuidSchema.safeParse("bukan-uuid").success).toBe(false);
    expect(UuidSchema.safeParse("").success).toBe(false);
  });
});

describe("SafeHttpUrlSchema", () => {
  it("accepts public http and https URLs", () => {
    expect(SafeHttpUrlSchema.parse("  https://bengkel.example.com/profil  ")).toBe(
      "https://bengkel.example.com/profil",
    );
  });

  it("rejects javascript:, data:, embedded credentials, and private/localhost hosts", () => {
    expect(SafeHttpUrlSchema.safeParse("javascript:alert(1)").success).toBe(false);
    expect(SafeHttpUrlSchema.safeParse("data:text/html,<script>").success).toBe(false);
    expect(SafeHttpUrlSchema.safeParse("https://user:pass@example.com").success).toBe(false);
    expect(SafeHttpUrlSchema.safeParse("http://localhost:3000").success).toBe(false);
    expect(SafeHttpUrlSchema.safeParse("http://127.0.0.1/admin").success).toBe(false);
    expect(SafeHttpUrlSchema.safeParse("http://192.168.1.1").success).toBe(false);
  });
});

describe("GoogleMapsUrlSchema", () => {
  it("accepts official Google Maps domains", () => {
    expect(GoogleMapsUrlSchema.parse("  https://maps.app.goo.gl/abc123  ")).toBe(
      "https://maps.app.goo.gl/abc123",
    );
    expect(
      GoogleMapsUrlSchema.safeParse("https://www.google.com/maps/place/Bengkel/@-7.98,112.63,17z")
        .success,
    ).toBe(true);
  });

  it("rejects non-Google-Maps domains, non-HTTP schemes, and overly long URLs", () => {
    expect(GoogleMapsUrlSchema.safeParse("https://evil.com/maps").success).toBe(false);
    expect(GoogleMapsUrlSchema.safeParse("javascript:alert(1)").success).toBe(false);
    expect(
      GoogleMapsUrlSchema.safeParse(`https://maps.app.goo.gl/${"a".repeat(2000)}`).success,
    ).toBe(false);
  });
});

describe("WhatsappUrlSchema", () => {
  it("normalizes Indonesian local and international numbers to https://wa.me/62...", () => {
    expect(WhatsappUrlSchema.parse("0812-3456-7890")).toBe("https://wa.me/6281234567890");
    expect(WhatsappUrlSchema.parse("+62 812 3456 7890")).toBe("https://wa.me/6281234567890");
    expect(WhatsappUrlSchema.parse("https://wa.me/6281234567890")).toBe(
      "https://wa.me/6281234567890",
    );
  });

  it("rejects non-numeric strings, malformed wa.me URLs, too short (<8), and too long (>15) numbers", () => {
    expect(WhatsappUrlSchema.safeParse("").success).toBe(false);
    expect(WhatsappUrlSchema.safeParse("hubungi kami").success).toBe(false);
    expect(WhatsappUrlSchema.safeParse("0812abc").success).toBe(false);
    expect(WhatsappUrlSchema.safeParse("https://wa.me/halo").success).toBe(false);
    expect(WhatsappUrlSchema.safeParse("08123").success).toBe(false);
    expect(WhatsappUrlSchema.safeParse("62812345678901234").success).toBe(false);
  });
});

describe("OptionalLocalPhoneSchema", () => {
  it("converts blank strings to null and preserves formatted local phone numbers", () => {
    expect(OptionalLocalPhoneSchema.parse("   ")).toBeNull();
    expect(OptionalLocalPhoneSchema.parse("  (0341) 456789  ")).toBe("(0341) 456789");
  });

  it("rejects non-empty values with fewer than 6 digits or exceeding 30 characters", () => {
    expect(OptionalLocalPhoneSchema.safeParse("12345").success).toBe(false);
    expect(OptionalLocalPhoneSchema.safeParse("0341-12345678901234567890123456").success).toBe(
      false,
    );
  });
});

describe("CoordinatePairSchema", () => {
  it("accepts valid finite coordinates within Earth bounds", () => {
    expect(CoordinatePairSchema.parse({ lat: -7.98, lng: 112.63 })).toEqual({
      lat: -7.98,
      lng: 112.63,
    });
    expect(CoordinatePairSchema.safeParse({ lat: -90, lng: 180 }).success).toBe(true);
  });

  it("rejects NaN, Infinity, and out-of-range coordinates", () => {
    expect(CoordinatePairSchema.safeParse({ lat: Number.NaN, lng: 112 }).success).toBe(false);
    expect(CoordinatePairSchema.safeParse({ lat: 91, lng: 112 }).success).toBe(false);
    expect(CoordinatePairSchema.safeParse({ lat: -91, lng: 112 }).success).toBe(false);
    expect(CoordinatePairSchema.safeParse({ lat: -7.9, lng: 181 }).success).toBe(false);
    expect(CoordinatePairSchema.safeParse({ lat: -7.9, lng: -181 }).success).toBe(false);
  });
});

describe("WorkshopAreaSchema & SlugSchema", () => {
  it("accepts official directory areas and rejects unknown areas", () => {
    expect(WorkshopAreaSchema.parse("Kota Malang")).toBe("Kota Malang");
    expect(WorkshopAreaSchema.safeParse("Jakarta Selatan").success).toBe(false);
  });

  it("accepts valid lowercase hyphenated slugs and rejects uppercase or special chars", () => {
    expect(SlugSchema.parse("  bengkel-jaya-1  ")).toBe("bengkel-jaya-1");
    expect(SlugSchema.safeParse("Bengkel-Jaya").success).toBe(false);
    expect(SlugSchema.safeParse("bengkel_jaya").success).toBe(false);
    expect(SlugSchema.safeParse("-bengkel-").success).toBe(false);
    expect(SlugSchema.safeParse("a").success).toBe(false);
  });
});
