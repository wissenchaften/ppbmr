import { describe, expect, it } from "vitest";
import {
  buildWhatsAppUrl,
  buildConsultationWhatsAppUrl,
  formatDate,
  stripMarkdownExcerpt,
  parseSearchQuery,
  matchesWorkshopSearch,
  calculateDistanceKm,
  formatDistance,
  parseWorkshopOpenStatus,
  getWorkshopCompletenessScore,
} from "@/lib/index-helpers";

describe("index-helpers", () => {
  describe("buildWhatsAppUrl", () => {
    it("returns null when phone/wa is empty or undefined", () => {
      expect(buildWhatsAppUrl(null)).toBeNull();
      expect(buildWhatsAppUrl(undefined)).toBeNull();
      expect(buildWhatsAppUrl("")).toBeNull();
      expect(buildWhatsAppUrl("   ")).toBeNull();
    });

    it("formats 08xx number to 628xx with prefilled inquiry message", () => {
      const url = buildWhatsAppUrl("081234567890", "Bengkel Berkah");
      expect(url).toContain("https://wa.me/6281234567890?text=");
      expect(url).toContain(encodeURIComponent("Halo Bengkel Berkah"));
    });

    it("keeps 62xx prefix when already present", () => {
      const url = buildWhatsAppUrl("+62 812-9876-5432", "Bengkel Maju");
      expect(url).toContain("https://wa.me/6281298765432");
      expect(url).toContain(encodeURIComponent("Bengkel Maju"));
    });

    it("strips parentheses, dashes, and extra whitespace correctly", () => {
      const url = buildWhatsAppUrl("(0341) 555-123", "Bengkel Malang");
      expect(url).toContain("https://wa.me/62341555123");
    });
  });

  describe("formatDate", () => {
    it("returns empty string for null or undefined", () => {
      expect(formatDate(null)).toBe("");
      expect(formatDate(undefined)).toBe("");
      expect(formatDate("invalid-date")).toBe("");
    });

    it("formats valid ISO date into Indonesian format", () => {
      const formatted = formatDate("2026-11-03T10:00:00Z");
      expect(formatted).toContain("2026");
      expect(formatted).toMatch(/Nov/i);
    });
  });

  describe("stripMarkdownExcerpt", () => {
    it("returns empty string for empty input", () => {
      expect(stripMarkdownExcerpt("")).toBe("");
    });

    it("strips markdown headers, bold, italics, and links", () => {
      const raw =
        "### Tips Merawat Mesin\n\nSelalu ganti oli secara **rutin** dan gunakan [filter berkualitas](https://example.com).";
      const excerpt = stripMarkdownExcerpt(raw, 200);
      expect(excerpt).not.toContain("###");
      expect(excerpt).not.toContain("**");
      expect(excerpt).not.toContain("https://example.com");
      expect(excerpt).toContain("Tips Merawat Mesin");
      expect(excerpt).toContain("rutin");
    });

    it("truncates content with ellipsis when exceeding maxLen", () => {
      const longText =
        "Ini adalah artikel yang sangat panjang tentang bagaimana cara merawat mobil Anda di musim hujan agar tidak mudah berkarat pada bagian kolong dan roda.";
      const excerpt = stripMarkdownExcerpt(longText, 40);
      expect(excerpt.endsWith("…")).toBe(true);
      expect(excerpt.length).toBeLessThanOrEqual(42);
    });
  });

  describe("parseSearchQuery", () => {
    it("handles empty or whitespace-only queries", () => {
      expect(parseSearchQuery("")).toEqual({
        rawQuery: "",
        effectiveTokens: [],
        isGenericOnly: false,
        hasProximityIntent: false,
      });
      expect(parseSearchQuery("   ")).toEqual({
        rawQuery: "",
        effectiveTokens: [],
        isGenericOnly: false,
        hasProximityIntent: false,
      });
    });

    it("identifies generic-only queries ('bengkel', 'mobil', 'bengkel mobil')", () => {
      const q1 = parseSearchQuery("bengkel");
      expect(q1.isGenericOnly).toBe(true);
      expect(q1.hasProximityIntent).toBe(false);
      expect(q1.effectiveTokens).toEqual([]);

      const q2 = parseSearchQuery("  BENGKEL  ");
      expect(q2.isGenericOnly).toBe(true);
      expect(q2.effectiveTokens).toEqual([]);

      const q3 = parseSearchQuery("bengkel mobil");
      expect(q3.isGenericOnly).toBe(true);
      expect(q3.effectiveTokens).toEqual([]);

      const q4 = parseSearchQuery("mobil");
      expect(q4.isGenericOnly).toBe(true);
      expect(q4.effectiveTokens).toEqual([]);
    });

    it("identifies proximity intent ('bengkel terdekat', 'bengkel ac terdekat', 'dekat sini')", () => {
      const q1 = parseSearchQuery("bengkel terdekat");
      expect(q1.hasProximityIntent).toBe(true);
      expect(q1.isGenericOnly).toBe(true);
      expect(q1.effectiveTokens).toEqual([]);

      const q2 = parseSearchQuery("bengkel ac terdekat");
      expect(q2.hasProximityIntent).toBe(true);
      expect(q2.isGenericOnly).toBe(false);
      expect(q2.effectiveTokens).toEqual(["ac"]);

      const q3 = parseSearchQuery("servis ban dekat");
      expect(q3.hasProximityIntent).toBe(true);
      expect(q3.effectiveTokens).toEqual(["servis", "ban"]);
    });

    it("extracts effective tokens when additional keywords are typed after 'bengkel'", () => {
      const q1 = parseSearchQuery("bengkel ac");
      expect(q1.isGenericOnly).toBe(false);
      expect(q1.effectiveTokens).toEqual(["ac"]);

      const q2 = parseSearchQuery("bengkel mobil sukun");
      expect(q2.isGenericOnly).toBe(false);
      expect(q2.effectiveTokens).toEqual(["sukun"]);

      const q3 = parseSearchQuery("bengkel cat oven batu");
      expect(q3.isGenericOnly).toBe(false);
      expect(q3.effectiveTokens).toEqual(["cat", "oven", "batu"]);
    });

    it("filters out stopwords regardless of word position", () => {
      const q = parseSearchQuery("cat oven bengkel batu");
      expect(q.isGenericOnly).toBe(false);
      expect(q.effectiveTokens).toEqual(["cat", "oven", "batu"]);
    });
  });

  describe("matchesWorkshopSearch", () => {
    const mockWorkshopA = {
      name: "Auto Service Sejahtera",
      address: "Jl. Soekarno Hatta No. 12",
      area: "Kota Malang",
      services: ["Servis AC", "Ganti Oli", "Tune Up"],
      benefits: ["Garansi Servis", "Ruang Tunggu Ber-AC"],
      description: "Spesialis servis AC dan kelistrikan mobil",
      promo_title: "Diskon 20% Kuras Freon",
    };

    const mockWorkshopB = {
      name: "Bengkel 99 Sukun",
      address: "Jl. S. Supriadi No. 99",
      area: "Kota Malang",
      services: ["Cat & Body Repair", "Oven"],
      benefits: ["Free Wi-Fi"],
      description: "Ahli perbaikan bodi mobil",
      promo_title: null,
    };

    it("matches all workshops when search is empty", () => {
      const parsed = parseSearchQuery("");
      expect(matchesWorkshopSearch(mockWorkshopA, parsed)).toBe(true);
      expect(matchesWorkshopSearch(mockWorkshopB, parsed)).toBe(true);
    });

    it("matches all workshops when user searches only 'bengkel' or 'bengkel mobil'", () => {
      const parsedBengkel = parseSearchQuery("bengkel");
      expect(matchesWorkshopSearch(mockWorkshopA, parsedBengkel)).toBe(true);
      expect(matchesWorkshopSearch(mockWorkshopB, parsedBengkel)).toBe(true);

      const parsedBengkelMobil = parseSearchQuery("bengkel mobil");
      expect(matchesWorkshopSearch(mockWorkshopA, parsedBengkelMobil)).toBe(true);
      expect(matchesWorkshopSearch(mockWorkshopB, parsedBengkelMobil)).toBe(true);
    });

    it("matches only the relevant workshop when searching for subsequent keyword (e.g. 'bengkel ac')", () => {
      const parsedAc = parseSearchQuery("bengkel ac");
      expect(matchesWorkshopSearch(mockWorkshopA, parsedAc)).toBe(true);
      expect(matchesWorkshopSearch(mockWorkshopB, parsedAc)).toBe(false);
    });

    it("supports multi-token AND matching (e.g. 'bengkel 99 sukun')", () => {
      const parsed = parseSearchQuery("bengkel 99 sukun");
      expect(matchesWorkshopSearch(mockWorkshopA, parsed)).toBe(false);
      expect(matchesWorkshopSearch(mockWorkshopB, parsed)).toBe(true);
    });

    it("matches location and service in any token order", () => {
      const parsed = parseSearchQuery("bengkel soekarno ac");
      expect(matchesWorkshopSearch(mockWorkshopA, parsed)).toBe(true);
      expect(matchesWorkshopSearch(mockWorkshopB, parsed)).toBe(false);
    });

    it("matches benefits and promo_title tokens when searched", () => {
      expect(matchesWorkshopSearch(mockWorkshopA, parseSearchQuery("garansi"))).toBe(true);
      expect(matchesWorkshopSearch(mockWorkshopB, parseSearchQuery("garansi"))).toBe(false);
      expect(matchesWorkshopSearch(mockWorkshopA, parseSearchQuery("freon"))).toBe(true);
    });
  });

  describe("calculateDistanceKm", () => {
    it("returns 0 for identical points", () => {
      expect(calculateDistanceKm(-7.9786, 112.6318, -7.9786, 112.6318)).toBe(0);
    });

    it("calculates realistic distance between Malang and Batu (~16.5 km)", () => {
      // Alun-Alun Malang: -7.9826, 112.6308
      // Alun-Alun Batu: -7.8712, 112.5273
      const dist = calculateDistanceKm(-7.9826, 112.6308, -7.8712, 112.5273);
      expect(dist).toBeGreaterThan(15);
      expect(dist).toBeLessThan(18);
    });
  });

  describe("formatDistance", () => {
    it("formats distances under 1 km as meters", () => {
      expect(formatDistance(0.35)).toBe("350 m");
      expect(formatDistance(0.08)).toBe("80 m");
      expect(formatDistance(0.99)).toBe("990 m");
    });

    it("formats distances of 1 km and above with one decimal place", () => {
      expect(formatDistance(1.0)).toBe("1.0 km");
      expect(formatDistance(2.45)).toBe("2.5 km");
      expect(formatDistance(15.2)).toBe("15.2 km");
    });
  });

  describe("buildConsultationWhatsAppUrl", () => {
    it("formats service, vehicle, complaint, schedule, and optional sender into WhatsApp text", () => {
      const url = buildConsultationWhatsAppUrl("081234567890", "Bengkel Jaya", {
        service: "Servis AC",
        vehicle: "Avanza 2020",
        complaint: "AC kurang dingin",
        schedule: "Sabtu pagi",
        sender: "Budi Santoso",
      });
      expect(url).toContain("https://wa.me/6281234567890?text=");
      const decoded = decodeURIComponent(url?.split("text=")[1] ?? "");
      expect(decoded).toContain("Bengkel Jaya");
      expect(decoded).toContain("Pengirim: Budi Santoso");
      expect(decoded).toContain("Layanan: Servis AC");
      expect(decoded).toContain("Kendaraan: Avanza 2020");
      expect(decoded).toContain("Keluhan: AC kurang dingin");
      expect(decoded).toContain("Rencana datang: Sabtu pagi");
    });
  });

  describe("parseWorkshopOpenStatus", () => {
    it("recognizes 24 Jam schedule", () => {
      expect(parseWorkshopOpenStatus("24 Jam (Layanan Panggilan Darurat)")).toEqual({
        isOpen: true,
        is24Hours: true,
        label: "Buka 24 Jam",
      });
    });

    it("detects open and closed status using Asia/Jakarta day and time", () => {
      // 2026-11-27 is Friday. 03:00 UTC = 10:00 WIB
      const fridayMorning = new Date("2026-11-27T03:00:00Z");
      expect(parseWorkshopOpenStatus("Senin - Sabtu: 08.00 - 17.00", fridayMorning)).toEqual({
        isOpen: true,
        is24Hours: false,
        label: "Buka Sekarang",
      });

      // 12:00 UTC = 19:00 WIB
      const fridayEvening = new Date("2026-11-27T12:00:00Z");
      expect(parseWorkshopOpenStatus("Senin - Sabtu: 08.00 - 17.00", fridayEvening)).toEqual({
        isOpen: false,
        is24Hours: false,
        label: "Sedang Tutup",
      });

      // 2026-11-29 is Sunday. 03:00 UTC = 10:00 WIB
      const sundayMorning = new Date("2026-11-29T03:00:00Z");
      expect(parseWorkshopOpenStatus("Senin - Sabtu: 08.00 - 17.00", sundayMorning)).toEqual({
        isOpen: false,
        is24Hours: false,
        label: "Sedang Tutup",
      });
    });

    it("handles split weekday/Saturday hours", () => {
      // 2026-11-28 is Saturday. 06:00 UTC = 13:00 WIB, 08:00 UTC = 15:00 WIB
      const saturdayOpen = new Date("2026-11-28T06:00:00Z");
      const saturdayClosed = new Date("2026-11-28T08:00:00Z");
      const schedule = "Senin - Jumat: 08.00 - 16.00, Sabtu: 08.00 - 14.00";
      expect(parseWorkshopOpenStatus(schedule, saturdayOpen)?.isOpen).toBe(true);
      expect(parseWorkshopOpenStatus(schedule, saturdayClosed)?.isOpen).toBe(false);
    });

    it("returns null when day specification is absent so it never guesses", () => {
      expect(parseWorkshopOpenStatus("08.00 - 17.00")).toBeNull();
      expect(parseWorkshopOpenStatus(null)).toBeNull();
    });
  });

  describe("getWorkshopCompletenessScore", () => {
    it("scores a richly filled profile higher than a minimal profile", () => {
      const minimal = getWorkshopCompletenessScore({ services: [], benefits: [] });
      const rich = getWorkshopCompletenessScore({
        logo_url: "https://example.com/logo.png",
        description: "Spesialis AC & Kelistrikan",
        services: ["Servis AC"],
        benefits: ["Garansi Servis"],
        hours: "Senin - Sabtu: 08.00 - 17.00",
        whatsapp: "081234567890",
        profile_article: "Artikel profil panjang",
        promo_title: "Diskon 20%",
        maps_url: "https://maps.app.goo.gl/abc",
        instagram: "https://instagram.com/bengkel",
      });
      expect(rich).toBeGreaterThan(minimal);
    });
  });
});
