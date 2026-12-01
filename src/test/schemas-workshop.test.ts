import { describe, expect, it } from "vitest";
import { parseWithSchema } from "@/lib/schemas/common";
import {
  AdminWorkshopFormSchema,
  OptionalFacebookUrlSchema,
  OptionalInstagramUrlSchema,
  OptionalTiktokUrlSchema,
  OptionalWebsiteUrlSchema,
  OptionalWhatsappUrlSchema,
  OptionalYoutubeUrlSchema,
  WorkshopApplicationSchema,
  WorkshopProfileUpdateSchema,
} from "@/lib/schemas/workshop";

describe("Social, website, and WhatsApp normalizer schemas", () => {
  it("normalizes blank values to null", () => {
    expect(OptionalWebsiteUrlSchema.parse("   ")).toBeNull();
    expect(OptionalInstagramUrlSchema.parse("")).toBeNull();
    expect(OptionalTiktokUrlSchema.parse("  ")).toBeNull();
    expect(OptionalYoutubeUrlSchema.parse("")).toBeNull();
    expect(OptionalFacebookUrlSchema.parse("")).toBeNull();
    expect(OptionalWhatsappUrlSchema.parse("   ")).toBeNull();
  });

  it("normalizes handles and safe URLs to https://...", () => {
    expect(OptionalWebsiteUrlSchema.parse("bengkelmaju.id")).toBe("https://bengkelmaju.id");
    expect(OptionalWebsiteUrlSchema.parse("https://bengkelmaju.id/servis")).toBe(
      "https://bengkelmaju.id/servis",
    );

    expect(OptionalInstagramUrlSchema.parse("@bengkel_maju")).toBe(
      "https://instagram.com/bengkel_maju",
    );
    expect(OptionalInstagramUrlSchema.parse("https://www.instagram.com/bengkel_maju/")).toBe(
      "https://www.instagram.com/bengkel_maju/",
    );

    expect(OptionalTiktokUrlSchema.parse("bengkel.malang")).toBe(
      "https://tiktok.com/@bengkel.malang",
    );
    expect(OptionalTiktokUrlSchema.parse("https://www.tiktok.com/@bengkel.malang")).toBe(
      "https://www.tiktok.com/@bengkel.malang",
    );

    expect(OptionalYoutubeUrlSchema.parse("bengkelchannel")).toBe(
      "https://youtube.com/@bengkelchannel",
    );
    expect(OptionalYoutubeUrlSchema.parse("https://www.youtube.com/c/BengkelChannel")).toBe(
      "https://www.youtube.com/c/BengkelChannel",
    );

    expect(OptionalFacebookUrlSchema.parse("bengkel.official")).toBe(
      "https://facebook.com/bengkel.official",
    );
    expect(OptionalFacebookUrlSchema.parse("https://m.facebook.com/bengkel.official")).toBe(
      "https://m.facebook.com/bengkel.official",
    );

    expect(OptionalWhatsappUrlSchema.parse("0812-3456-7890")).toBe("https://wa.me/6281234567890");
  });

  it("rejects javascript:, data:, wrong platform domains, internal hosts, and invalid WhatsApp", () => {
    expect(OptionalWebsiteUrlSchema.safeParse("javascript:alert(1)").success).toBe(false);
    expect(OptionalWebsiteUrlSchema.safeParse("http://localhost:3000").success).toBe(false);

    expect(OptionalInstagramUrlSchema.safeParse("javascript:alert(1)").success).toBe(false);
    expect(OptionalInstagramUrlSchema.safeParse("https://evil.com/bengkel").success).toBe(false);
    expect(OptionalInstagramUrlSchema.safeParse("bad handle").success).toBe(false);

    expect(OptionalTiktokUrlSchema.safeParse("javascript:alert(1)").success).toBe(false);
    expect(OptionalTiktokUrlSchema.safeParse("https://evil.com/@bengkel").success).toBe(false);

    expect(OptionalYoutubeUrlSchema.safeParse("javascript:alert(1)").success).toBe(false);
    expect(OptionalYoutubeUrlSchema.safeParse("https://evil.com/@bengkel").success).toBe(false);

    expect(OptionalFacebookUrlSchema.safeParse("data:text/html,hi").success).toBe(false);
    expect(OptionalFacebookUrlSchema.safeParse("https://evil.com/page").success).toBe(false);

    expect(OptionalWhatsappUrlSchema.safeParse("bukan-nomor").success).toBe(false);
    expect(OptionalWhatsappUrlSchema.safeParse("https://wa.me/halo").success).toBe(false);
    expect(OptionalWhatsappUrlSchema.safeParse("08123").success).toBe(false);
  });
});

describe("WorkshopProfileUpdateSchema", () => {
  const validInput = {
    name: "  Bengkel Maju Jaya  ",
    address: "  Jl. Soekarno Hatta No. 99, Malang  ",
    area: "Kota Malang",
    services: ["  Tune Up ", "Ganti Oli"],
    benefits: ["Ruang Tunggu AC"],
    maps_url: "https://maps.app.goo.gl/abc123",
    lat: -7.95,
    lng: 112.61,
    logo_url: "https://cdn.example.com/logo.webp",
    organization_profile: "Anggota resmi PPBMR.",
    description: "Spesialis mesin dan AC mobil.",
    phone: "(0341) 555101",
    hours: "08.00 - 17.00",
    website: "bengkelmaju.id",
    instagram: "@bengkelmaju",
    facebook: "bengkelmaju.fb",
    youtube: "@bengkelmaju",
    tiktok: "bengkelmaju",
    whatsapp: "081234567890",
    profile_article: "## Profil Bengkel\nBerpengalaman sejak 2010.",
    isPromoActive: true,
    promo_title: "Diskon 20% Tune Up",
    promo_text: "Berlaku hari Senin - Jumat.",
  };

  it("normalizes and returns clean payload on valid input", () => {
    const res = parseWithSchema(WorkshopProfileUpdateSchema, validInput);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.name).toBe("Bengkel Maju Jaya");
      expect(res.data.address).toBe("Jl. Soekarno Hatta No. 99, Malang");
      expect(res.data.services).toEqual(["Tune Up", "Ganti Oli"]);
      expect(res.data.website).toBe("https://bengkelmaju.id");
      expect(res.data.instagram).toBe("https://instagram.com/bengkelmaju");
      expect(res.data.whatsapp).toBe("https://wa.me/6281234567890");
      expect(res.data.promo_title).toBe("Diskon 20% Tune Up");
    }
  });

  it("rejects empty name or address, invalid area, and invalid promo without title", () => {
    const emptyName = parseWithSchema(WorkshopProfileUpdateSchema, { ...validInput, name: "  " });
    expect(emptyName.ok).toBe(false);
    if (!emptyName.ok) expect(emptyName.fieldErrors["name"]).toBeTruthy();

    const emptyAddr = parseWithSchema(WorkshopProfileUpdateSchema, {
      ...validInput,
      address: "abc",
    });
    expect(emptyAddr.ok).toBe(false);
    if (!emptyAddr.ok) expect(emptyAddr.fieldErrors["address"]).toBeTruthy();

    const badArea = parseWithSchema(WorkshopProfileUpdateSchema, {
      ...validInput,
      area: "Jakarta Pusat",
    });
    expect(badArea.ok).toBe(false);
    if (!badArea.ok) expect(badArea.fieldErrors["area"]).toBeTruthy();

    const missingPromoTitle = parseWithSchema(WorkshopProfileUpdateSchema, {
      ...validInput,
      isPromoActive: true,
      promo_title: " ",
    });
    expect(missingPromoTitle.ok).toBe(false);
    if (!missingPromoTitle.ok) expect(missingPromoTitle.fieldErrors["promo_title"]).toBeTruthy();
  });

  it("clears promo fields when isPromoActive is false", () => {
    const res = parseWithSchema(WorkshopProfileUpdateSchema, {
      ...validInput,
      isPromoActive: false,
      promo_title: "",
      promo_text: "Teks lama",
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.promo_title).toBeNull();
      expect(res.data.promo_text).toBeNull();
    }
  });

  it("enforces max 25 items and max 60 chars per chip for services and benefits", () => {
    const tooMany = Array.from({ length: 26 }, (_, i) => `Layanan ${i + 1}`);
    const resCount = parseWithSchema(WorkshopProfileUpdateSchema, {
      ...validInput,
      services: tooMany,
    });
    expect(resCount.ok).toBe(false);
    if (!resCount.ok) expect(resCount.fieldErrors["services"]).toBeTruthy();

    const tooLongItem = ["A".repeat(61)];
    const resLen = parseWithSchema(WorkshopProfileUpdateSchema, {
      ...validInput,
      benefits: tooLongItem,
    });
    expect(resLen.ok).toBe(false);
  });
});

describe("AdminWorkshopFormSchema", () => {
  const validAdmin = {
    name: "Bengkel Nusantara",
    slug: "bengkel-nusantara",
    area: "Kota Batu",
    address: "Jl. Diponegoro No. 12, Batu",
    maps_url: "https://maps.app.goo.gl/nusantara",
    lat: -7.87,
    lng: 112.52,
    phone: "0341-591234",
    whatsapp: "081333444555",
    hours: "08.00-17.00",
    description: "Servis berkala dan spooring.",
    services: ["Spooring", "Balancing"],
    sort_order: "2",
    is_active: true,
  };

  it("parses valid admin workshop payload including integer sort_order and coordinates", () => {
    const res = parseWithSchema(AdminWorkshopFormSchema, validAdmin);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.sort_order).toBe(2);
      expect(res.data.whatsapp).toBe("https://wa.me/6281333444555");
    }
  });

  it("rejects non-integer sort_order, out-of-range coords, and invalid slug", () => {
    const badOrder = parseWithSchema(AdminWorkshopFormSchema, { ...validAdmin, sort_order: "1.5" });
    expect(badOrder.ok).toBe(false);
    if (!badOrder.ok) expect(badOrder.fieldErrors["sort_order"]).toBeTruthy();

    const badLat = parseWithSchema(AdminWorkshopFormSchema, { ...validAdmin, lat: 95 });
    expect(badLat.ok).toBe(false);

    const badSlug = parseWithSchema(AdminWorkshopFormSchema, {
      ...validAdmin,
      slug: "Bengkel Nusantara!",
    });
    expect(badSlug.ok).toBe(false);
  });
});

describe("WorkshopApplicationSchema", () => {
  it("validates official area, phone digits, Maps URL, coordinates, and note length", () => {
    const ok = parseWithSchema(WorkshopApplicationSchema, {
      workshop_name: "Bengkel Karya",
      area: "Sidoarjo",
      address: "Jl. Ahmad Yani No. 5, Sidoarjo",
      phone: "08123456789",
      maps_url: "https://maps.app.goo.gl/karya",
      lat: -7.45,
      lng: 112.71,
      notes: "Anggota baru PPBMR.",
    });
    expect(ok.ok).toBe(true);

    const bad = parseWithSchema(WorkshopApplicationSchema, {
      workshop_name: "A",
      area: "Bandung",
      address: "Jl.",
      phone: "123",
      maps_url: "https://evil.com/maps",
      lat: 120,
      lng: 112.7,
      notes: "x".repeat(501),
    });
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(bad.fieldErrors["workshop_name"]).toBeTruthy();
      expect(bad.fieldErrors["area"]).toBeTruthy();
      expect(bad.fieldErrors["address"]).toBeTruthy();
      expect(bad.fieldErrors["phone"]).toBeTruthy();
      expect(bad.fieldErrors["maps_url"]).toBeTruthy();
      expect(bad.fieldErrors["lat"]).toBeTruthy();
      expect(bad.fieldErrors["notes"]).toBeTruthy();
    }
  });
});
