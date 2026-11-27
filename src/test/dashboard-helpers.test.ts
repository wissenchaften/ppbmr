import { describe, expect, it } from "vitest";
import type { Tables } from "@/integrations/supabase/types";
import {
  getProfileCompletion,
  isWorkshopFormDirty,
  workshopToFormState,
} from "@/components/dashboard/constants";

function makeWorkshop(overrides: Partial<Tables<"workshops">> = {}): Tables<"workshops"> {
  return {
    id: "ws-1",
    name: "Bengkel Maju Jaya",
    slug: "bengkel-maju-jaya",
    address: "Jl. Soekarno Hatta No. 10",
    area: "Kota Malang",
    lat: -7.95,
    lng: 112.61,
    services: ["Ganti Oli", "Tune Up"],
    benefits: ["Garansi Servis"],
    maps_url: "https://maps.app.goo.gl/abc",
    logo_url: "https://example.com/logo.webp",
    organization_profile: "Anggota PPBMR",
    description: "Spesialis mesin dan kaki-kaki",
    phone: "0341-555123",
    hours: "Senin - Sabtu: 08.00 - 17.00",
    website: "https://majujaya.id",
    instagram: "https://instagram.com/majujaya",
    facebook: null,
    youtube: null,
    tiktok: null,
    whatsapp: "https://wa.me/628123456789",
    profile_article: "## Tentang Kami\nBerdiri sejak 2010.",
    promo_title: null,
    promo_text: null,
    owner_id: "user-1",
    is_active: true,
    sort_order: 1,
    created_at: "2026-01-01T00:00:00Z",
    ...overrides,
  };
}

describe("dashboard helpers", () => {
  it("reports not dirty when form matches saved workshop", () => {
    const w = makeWorkshop();
    const form = workshopToFormState(w);
    expect(isWorkshopFormDirty(form, false, w)).toBe(false);
  });

  it("detects dirty state when text, whatsapp display, array, or promo toggle changes", () => {
    const w = makeWorkshop();
    const base = workshopToFormState(w);

    expect(isWorkshopFormDirty({ ...base, name: "Bengkel Baru" }, false, w)).toBe(true);
    expect(isWorkshopFormDirty({ ...base, services: ["Ganti Oli"] }, false, w)).toBe(true);
    expect(isWorkshopFormDirty(base, true, w)).toBe(true);

    // Same whatsapp written as 0812... should not be dirty against stored https://wa.me/62812...
    expect(isWorkshopFormDirty({ ...base, whatsapp: "08123456789" }, false, w)).toBe(false);
    expect(isWorkshopFormDirty({ ...base, whatsapp: "08129999999" }, false, w)).toBe(true);
  });

  it("computes completion percentage and maps missing fields to target sections", () => {
    const w = makeWorkshop({
      logo_url: null,
      whatsapp: null,
      description: null,
    });
    const form = workshopToFormState(w);
    const completion = getProfileCompletion(form, true);

    expect(completion.completed).toBe(5);
    expect(completion.total).toBe(8);
    expect(completion.percentage).toBe(63);
    expect(completion.missing).toEqual([
      { label: "Logo Bengkel", done: false, section: "identity" },
      { label: "Nomor WhatsApp", done: false, section: "services" },
      { label: "Slogan Singkat", done: false, section: "story" },
    ]);
  });
});
