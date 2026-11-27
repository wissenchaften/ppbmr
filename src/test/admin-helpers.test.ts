import { describe, expect, it } from "vitest";
import {
  buildModerationUpdatePayload,
  buildSecretariatWaUrl,
  buildWorkshopsCsv,
  countActiveAreas,
  formatAuditActionLabel,
  formatAuditStatusLabel,
  getWorkshopQualityFlags,
  isRejectionNoteValid,
  normalizeWhatsappDigits,
  paginateItems,
  parseAdminSearch,
  slugifyText,
} from "@/lib/admin-helpers";

describe("buildModerationUpdatePayload", () => {
  it("does not clear published_at when publishing an article", () => {
    const payload = buildModerationUpdatePayload(
      { status: "published", visibility: "public" },
      "  Bagus dan informatif  ",
    );
    expect(payload).toEqual({
      status: "published",
      visibility: "public",
      admin_note: "Bagus dan informatif",
    });
    expect("published_at" in payload).toBe(false);
  });

  it("sets published_at to null when unpublishing back to pending", () => {
    const payload = buildModerationUpdatePayload({ status: "pending" }, "  Perlu revisi foto ");
    expect(payload).toEqual({
      status: "pending",
      admin_note: "Perlu revisi foto",
      published_at: null,
    });
  });

  it("sets published_at to null and admin_note to null when rejecting with blank note", () => {
    const payload = buildModerationUpdatePayload({ status: "rejected" }, "   ");
    expect(payload).toEqual({
      status: "rejected",
      admin_note: null,
      published_at: null,
    });
  });
});

describe("admin helpers", () => {
  it("slugifies category and workshop names consistently", () => {
    expect(slugifyText("Tips & Perawatan!")).toBe("tips-perawatan");
    expect(slugifyText("  Bengkel Mobil  88  ")).toBe("bengkel-mobil-88");
  });

  it("normalizes Indonesian WhatsApp numbers", () => {
    expect(normalizeWhatsappDigits("0812-3456-7890")).toBe("6281234567890");
    expect(normalizeWhatsappDigits("+62 812 3456 7890")).toBe("6281234567890");
    expect(normalizeWhatsappDigits("")).toBe("");
  });

  it("builds secretariat WhatsApp URL with fallback", () => {
    expect(buildSecretariatWaUrl("0811223344")).toContain("https://wa.me/62811223344?text=");
    expect(buildSecretariatWaUrl(null)).toContain("https://wa.me/6281234567890?text=");
  });

  it("counts unique non-empty workshop areas", () => {
    expect(
      countActiveAreas([
        { area: "Kota Malang" },
        { area: "Kota Malang" },
        { area: "Kota Batu" },
        { area: "" },
        { area: null },
      ]),
    ).toBe(2);
  });

  it("evaluates workshop quality flags accurately", () => {
    expect(
      getWorkshopQualityFlags({
        logo_url: "https://cdn/logo.webp",
        maps_url: "https://maps.app.goo.gl/abc",
        whatsapp: "https://wa.me/628123",
      }),
    ).toEqual({
      hasLogo: true,
      hasMapsUrl: true,
      hasWhatsapp: true,
      isComplete: true,
      missingLabels: [],
    });

    expect(
      getWorkshopQualityFlags({
        logo_url: null,
        maps_url: "",
        whatsapp: null,
        phone: "081234",
      }),
    ).toEqual({
      hasLogo: false,
      hasMapsUrl: false,
      hasWhatsapp: true,
      isComplete: false,
      missingLabels: ["Logo", "Link Maps"],
    });
  });

  it("validates non-empty rejection notes", () => {
    expect(isRejectionNoteValid("")).toBe(false);
    expect(isRejectionNoteValid("   ")).toBe(false);
    expect(isRejectionNoteValid("Mohon lengkapi foto")).toBe(true);
  });

  it("builds RFC4180 CSV with BOM, formula-injection guard, and owner email mapping", () => {
    const owners = new Map([["u1", "owner@ppbmr.com"]]);
    const csv = buildWorkshopsCsv(
      [
        {
          name: 'Bengkel "Maju", Jaya',
          slug: "bengkel-maju",
          area: "Kota Malang",
          address: "=Jl. Raya No. 1",
          phone: "08123",
          whatsapp: "https://wa.me/628123",
          hours: "08.00-17.00",
          is_active: true,
          sort_order: 1,
          owner_id: "u1",
          maps_url: "https://maps.app.goo.gl/x",
          logo_url: "https://cdn/logo.webp",
          services: ["Tune Up", "AC"],
        },
      ],
      owners,
    );

    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain('"Bengkel ""Maju"", Jaya"');
    expect(csv).toContain("'=Jl. Raya No. 1");
    expect(csv).toContain("owner@ppbmr.com");
    expect(csv).toContain("Tune Up; AC");
  });

  it("formats audit action labels in Indonesian", () => {
    expect(formatAuditActionLabel("article_moderated")).toBe("Moderasi Artikel");
    expect(formatAuditActionLabel("workshop_application_approved")).toBe(
      "Setujui Pengajuan Bengkel",
    );
    expect(formatAuditActionLabel("custom_action")).toBe("custom_action");
  });

  it("formats audit status labels in Indonesian", () => {
    expect(formatAuditStatusLabel("pending")).toBe("Menunggu Review");
    expect(formatAuditStatusLabel("published")).toBe("Terbit");
    expect(formatAuditStatusLabel("rejected")).toBe("Ditolak");
    expect(formatAuditStatusLabel("draft")).toBe("Draf");
    expect(formatAuditStatusLabel("approved")).toBe("Disetujui");
  });

  it("paginates items safely and clamps out-of-range pages", () => {
    const list = Array.from({ length: 32 }, (_, i) => i + 1);
    const page1 = paginateItems(list, 1, 15);
    expect(page1.totalPages).toBe(3);
    expect(page1.startIndex).toBe(1);
    expect(page1.endIndex).toBe(15);
    expect(page1.items).toHaveLength(15);

    const pageOverflow = paginateItems(list, 99, 15);
    expect(pageOverflow.safePage).toBe(3);
    expect(pageOverflow.startIndex).toBe(31);
    expect(pageOverflow.endIndex).toBe(32);
    expect(pageOverflow.items).toEqual([31, 32]);

    const empty = paginateItems([], 1, 15);
    expect(empty.totalPages).toBe(1);
    expect(empty.startIndex).toBe(0);
    expect(empty.endIndex).toBe(0);
  });

  it("parses and normalizes admin URL search params", () => {
    expect(parseAdminSearch({})).toEqual({ tab: "overview" });
    expect(parseAdminSearch({ tab: "unknown" })).toEqual({ tab: "overview" });
    expect(parseAdminSearch({ tab: "articles" })).toEqual({ tab: "articles", sub: "review" });
    expect(parseAdminSearch({ tab: "articles", sub: "categories" })).toEqual({
      tab: "articles",
      sub: "categories",
    });
    expect(parseAdminSearch({ tab: "workshops", sub: "owners" })).toEqual({
      tab: "workshops",
      sub: "owners",
    });
    expect(parseAdminSearch({ tab: "reports", sub: "settings" })).toEqual({
      tab: "reports",
      sub: "settings",
    });
    expect(parseAdminSearch({ tab: "users", sub: "ignored" })).toEqual({ tab: "users" });
  });
});
