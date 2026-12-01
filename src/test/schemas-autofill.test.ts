import { describe, expect, it } from "vitest";
import {
  AUTOFILL_LIMITS,
  AutofillInputSchema,
  extractSafeScrapedLinks,
  normalizeAutofillWebsiteInput,
  parseAiGatewayAutofillResponse,
  pickSafeScrapedWebsite,
  ResolvedMapsOutputSchema,
  ResolveMapsInputSchema,
  safeJsonParse,
  sanitizeAiAutofillFields,
  sanitizeFallbackCoords,
} from "@/lib/schemas/autofill";
import { extractErrorMessage, parseWithSchema } from "@/lib/schemas/common";

describe("ResolveMapsInputSchema", () => {
  it("trims whitespace and accepts official Google Maps URLs", () => {
    const res = parseWithSchema(ResolveMapsInputSchema, {
      mapsUrl: "  https://maps.app.goo.gl/bengkel123  ",
    });
    expect(res).toEqual({
      ok: true,
      data: { mapsUrl: "https://maps.app.goo.gl/bengkel123" },
    });
  });

  it("rejects non-Google Maps domains, unsafe schemes, and URLs exceeding 2000 characters", () => {
    expect(
      parseWithSchema(ResolveMapsInputSchema, { mapsUrl: "https://evil.example.com/maps" }).ok,
    ).toBe(false);
    expect(parseWithSchema(ResolveMapsInputSchema, { mapsUrl: "javascript:alert(1)" }).ok).toBe(
      false,
    );
    expect(parseWithSchema(ResolveMapsInputSchema, { mapsUrl: "http://127.0.0.1/maps" }).ok).toBe(
      false,
    );
    expect(
      parseWithSchema(ResolveMapsInputSchema, {
        mapsUrl: `https://maps.app.goo.gl/${"a".repeat(2000)}`,
      }).ok,
    ).toBe(false);
  });
});

describe("AutofillInputSchema & normalizeAutofillWebsiteInput", () => {
  it("validates official Google Maps URL with optional safe HTTP/HTTPS website", () => {
    expect(
      parseWithSchema(AutofillInputSchema, {
        mapsUrl: "https://www.google.com/maps/place/Bengkel/@-7.98,112.63,17z",
        website: "  https://bengkelmalang.id/profil  ",
      }),
    ).toEqual({
      ok: true,
      data: {
        mapsUrl: "https://www.google.com/maps/place/Bengkel/@-7.98,112.63,17z",
        website: "https://bengkelmalang.id/profil",
      },
    });

    expect(
      parseWithSchema(AutofillInputSchema, {
        mapsUrl: "https://maps.app.goo.gl/abc",
        website: "   ",
      }),
    ).toEqual({
      ok: true,
      data: {
        mapsUrl: "https://maps.app.goo.gl/abc",
        website: undefined,
      },
    });
  });

  it("rejects unsafe website URLs (non-HTTP schemes, internal hosts, credentials, >500 chars)", () => {
    expect(
      parseWithSchema(AutofillInputSchema, {
        mapsUrl: "https://maps.app.goo.gl/abc",
        website: "javascript:alert(1)",
      }).ok,
    ).toBe(false);
    expect(
      parseWithSchema(AutofillInputSchema, {
        mapsUrl: "https://maps.app.goo.gl/abc",
        website: "http://127.0.0.1:8080/admin",
      }).ok,
    ).toBe(false);
    expect(
      parseWithSchema(AutofillInputSchema, {
        mapsUrl: "https://maps.app.goo.gl/abc",
        website: "https://user:pass@bengkel.id",
      }).ok,
    ).toBe(false);
    expect(
      parseWithSchema(AutofillInputSchema, {
        mapsUrl: "https://maps.app.goo.gl/abc",
        website: `https://bengkel.id/${"a".repeat(500)}`,
      }).ok,
    ).toBe(false);
  });

  it("normalizes schemeless domains and host:port while preserving explicit unsafe schemes for rejection", () => {
    expect(normalizeAutofillWebsiteInput("  ")).toBeUndefined();
    expect(normalizeAutofillWebsiteInput("bengkelanda.com")).toBe("https://bengkelanda.com");
    expect(normalizeAutofillWebsiteInput("bengkel.id:8080/profil")).toBe(
      "https://bengkel.id:8080/profil",
    );
    expect(normalizeAutofillWebsiteInput("https://bengkelanda.com")).toBe(
      "https://bengkelanda.com",
    );
    expect(normalizeAutofillWebsiteInput("javascript:alert(1)")).toBe("javascript:alert(1)");
  });
});

describe("sanitizeFallbackCoords & ResolvedMapsOutputSchema", () => {
  it("accepts finite Earth boundary coordinates and rejects out-of-range or non-finite values", () => {
    expect(sanitizeFallbackCoords("-90", "180")).toEqual({ lat: -90, lng: 180 });
    expect(sanitizeFallbackCoords(-7.9797, 112.6304)).toEqual({ lat: -7.9797, lng: 112.6304 });

    expect(sanitizeFallbackCoords("91", "112.63")).toBeNull();
    expect(sanitizeFallbackCoords("-91", "112.63")).toBeNull();
    expect(sanitizeFallbackCoords("-7.98", "181")).toBeNull();
    expect(sanitizeFallbackCoords("-7.98", "-181")).toBeNull();
    expect(sanitizeFallbackCoords(Number.NaN, 112.63)).toBeNull();
    expect(sanitizeFallbackCoords(Number.POSITIVE_INFINITY, 112.63)).toBeNull();
    expect(sanitizeFallbackCoords("", "112.63")).toBeNull();
  });

  it("validates structured resolved output", () => {
    expect(
      ResolvedMapsOutputSchema.safeParse({
        resolvedUrl: "https://www.google.com/maps/place/Bengkel/@-7.98,112.63,17z",
        lat: -7.98,
        lng: 112.63,
        placeName: "Bengkel Maju",
        placeId: "ChIJ123",
      }).success,
    ).toBe(true);

    expect(
      ResolvedMapsOutputSchema.safeParse({
        resolvedUrl: "https://evil.com/maps",
        lat: 95,
        lng: 112.63,
        placeName: null,
        placeId: null,
      }).success,
    ).toBe(false);
  });
});

describe("safeJsonParse, sanitizeAiAutofillFields & parseAiGatewayAutofillResponse", () => {
  it("handles truncated or invalid JSON safely without throwing", () => {
    expect(safeJsonParse('{"name":"Bengkel Maju')).toBeNull();
    expect(
      parseAiGatewayAutofillResponse({
        choices: [{ message: { tool_calls: [{ function: { arguments: '{"name":"Bengkel' } }] } }],
      }),
    ).toEqual({});
    expect(parseAiGatewayAutofillResponse({ choices: "invalid" })).toEqual({});
    expect(parseAiGatewayAutofillResponse(null)).toEqual({});
  });

  it("retains valid fields and drops wrong-typed or oversized fields via partial sanitization", () => {
    const rawArgs = JSON.stringify({
      name: "  Bengkel Injeksi Malang  ",
      address: 99999,
      phone: "0341-456789",
      hours: "Senin - Sabtu: 08.00 - 17.00",
      services: ["Ganti Oli", 42, "", "   ", "A".repeat(61), "Tune Up", "Ganti Oli"],
      benefits: "Ruang Tunggu Ber-AC",
      organization_profile: "X".repeat(AUTOFILL_LIMITS.organizationProfileMax + 1),
      description: "Spesialis mesin dan kelistrikan mobil",
      profile_article: "Paragraf profil bengkel.",
      promo_title: "Diskon Servis 15%",
      promo_text: ["bukan", "string"],
    });

    const parsed = parseAiGatewayAutofillResponse({
      choices: [{ message: { tool_calls: [{ function: { arguments: rawArgs } }] } }],
    });

    expect(parsed).toEqual({
      name: "Bengkel Injeksi Malang",
      phone: "0341-456789",
      hours: "Senin - Sabtu: 08.00 - 17.00",
      services: ["Ganti Oli", "Tune Up"],
      description: "Spesialis mesin dan kelistrikan mobil",
      profile_article: "Paragraf profil bengkel.",
      promo_title: "Diskon Servis 15%",
    });
  });

  it("caps services and benefits at 25 items and drops empty/non-object payloads", () => {
    const thirtyServices = Array.from({ length: 30 }, (_, i) => `Layanan ${i + 1}`);
    const result = sanitizeAiAutofillFields({
      services: thirtyServices,
      benefits: ["Garansi", "Wi-Fi Gratis"],
      address: "Jl. Soekarno Hatta No. 12",
      organization_profile: "Berdiri sejak 2010",
      promo_text: "Berlaku bulan ini",
    });

    expect(result.services).toHaveLength(25);
    expect(result.benefits).toEqual(["Garansi", "Wi-Fi Gratis"]);
    expect(result.address).toBe("Jl. Soekarno Hatta No. 12");
    expect(result.organization_profile).toBe("Berdiri sejak 2010");
    expect(result.promo_text).toBe("Berlaku bulan ini");

    expect(sanitizeAiAutofillFields([])).toEqual({});
    expect(sanitizeAiAutofillFields("string")).toEqual({});
  });
});

describe("HTML scraping link validation", () => {
  it("extracts only safe external website URLs from Maps HTML", () => {
    const html = `
      <a href="https://maps.google.com/foo">Google</a>
      <a href="http://127.0.0.1/internal">Internal</a>
      <a href="https://user:pass@bengkel.id">Creds</a>
      <a href="https://bengkelprima.co.id/profil">Website</a>
    `;
    expect(pickSafeScrapedWebsite(html)).toBe("https://bengkelprima.co.id/profil");
  });

  it("validates scraped social links against safe URLs and official platform hosts", () => {
    const html = `
      <a href="https://evil.com/?next=instagram.com/fake">Spoof IG</a>
      <a href="https://user:pass@instagram.com/bengkelprima">Creds IG</a>
      <a href="https://instagram.com/p/post123">Post IG</a>
      <a href="https://www.instagram.com/bengkelprima">Real IG</a>
      <a href="https://www.facebook.com/sharer/sharer.php?u=x">FB Sharer</a>
      <a href="https://facebook.com/bengkelprima.mlg">Real FB</a>
      <a href="http://localhost/youtube.com/@fake">Local YT</a>
      <a href="https://www.youtube.com/@bengkelprima">Real YT</a>
      <a href="https://www.tiktok.com/@bengkelprima">Real TikTok</a>
      <a href="https://wa.me/6281234567890">Real WA</a>
    `;

    expect(extractSafeScrapedLinks(html)).toEqual({
      instagram: "https://www.instagram.com/bengkelprima",
      facebook: "https://facebook.com/bengkelprima.mlg",
      youtube: "https://www.youtube.com/@bengkelprima",
      tiktok: "https://www.tiktok.com/@bengkelprima",
      whatsapp: "https://wa.me/6281234567890",
    });
  });
});

describe("extractErrorMessage", () => {
  it("returns readable messages from Error instances and JSON-encoded Zod issue arrays", () => {
    expect(
      extractErrorMessage(
        new Error("Tautan harus berasal dari domain resmi Google Maps."),
        "Fallback",
      ),
    ).toBe("Tautan harus berasal dari domain resmi Google Maps.");

    expect(
      extractErrorMessage(
        new Error(
          JSON.stringify([{ code: "custom", message: "URL tidak aman.", path: ["website"] }]),
        ),
        "Fallback",
      ),
    ).toBe("URL tidak aman.");

    expect(extractErrorMessage(new Error("   "), "Fallback")).toBe("Fallback");
    expect(extractErrorMessage(null, "Fallback")).toBe("Fallback");
  });
});
