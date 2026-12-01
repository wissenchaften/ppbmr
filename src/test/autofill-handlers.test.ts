import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { autofillFromMapsHandler, resolveMapsLinkHandler } from "@/lib/autofill.functions";

vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const builder = {
      middleware: () => builder,
      validator: () => builder,
      handler: () => vi.fn(),
    };
    return builder;
  },
}));

vi.mock("@/integrations/supabase/auth-middleware", () => ({
  requireSupabaseAuth: {},
}));

describe("autofill server handlers (boundary fetch mocks)", () => {
  const originalFetch = globalThis.fetch;
  const originalApiKey = process.env["LOVABLE_API_KEY"];

  beforeEach(() => {
    vi.restoreAllMocks();
    process.env["LOVABLE_API_KEY"] = "test-gateway-key";
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    if (originalApiKey === undefined) {
      delete process.env["LOVABLE_API_KEY"];
    } else {
      process.env["LOVABLE_API_KEY"] = originalApiKey;
    }
  });

  it("rejects non-Google Maps domains in resolveMapsLinkHandler", async () => {
    await expect(
      resolveMapsLinkHandler({ mapsUrl: "https://evil.example.com/maps" }),
    ).rejects.toThrow("Tautan harus berasal dari domain resmi Google Maps.");
  });

  it("discards out-of-range fallback HTML coordinates and keeps valid place metadata", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      url: "https://www.google.com/maps/place/Bengkel+Test",
      text: async () =>
        "<html><head><title>Bengkel Test - Google Maps</title></head><body>center=95.5%2C195.2</body></html>",
    } as unknown as Response);

    const res = await resolveMapsLinkHandler({ mapsUrl: "  https://maps.app.goo.gl/test123  " });
    expect(res).toEqual({
      resolvedUrl: "https://www.google.com/maps/place/Bengkel+Test",
      lat: null,
      lng: null,
      placeName: "Bengkel Test",
      placeId: null,
    });
  });

  it("accepts valid finite fallback HTML coordinates", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      url: "https://www.google.com/maps/search/?api=1&query=Bengkel+Malang",
      text: async () =>
        '<html><head><meta property="og:title" content="Bengkel Malang - Google Maps"></head><body>center=-7.9797%2C112.6304</body></html>',
    } as unknown as Response);

    const res = await resolveMapsLinkHandler({ mapsUrl: "https://maps.app.goo.gl/valid" });
    expect(res.lat).toBe(-7.9797);
    expect(res.lng).toBe(112.6304);
    expect(res.placeName).toBe("Bengkel Malang");
  });

  it("handles truncated AI gateway tool call JSON without crashing and preserves safe scraped links", async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce({
        url: "https://www.google.com/maps/place/Bengkel+Prima",
        text: async () =>
          '<a href="https://bengkelprima.co.id">Web</a><a href="http://127.0.0.1/secret">SSRF</a>',
      } as unknown as Response)
      .mockResolvedValueOnce({
        url: "https://bengkelprima.co.id",
        text: async () =>
          '<a href="https://instagram.com/bengkelprima">IG</a><a href="https://evil.com/tiktok.com/@spoof">Spoof</a>',
      } as unknown as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          choices: [
            {
              message: {
                tool_calls: [{ function: { arguments: '{"name": "Bengkel Prima", "addr' } }],
              },
            },
          ],
        }),
      } as unknown as Response);

    const res = await autofillFromMapsHandler({
      mapsUrl: "https://maps.app.goo.gl/prima",
    });

    expect(res).toEqual({
      website: "https://bengkelprima.co.id",
      instagram: "https://instagram.com/bengkelprima",
      facebook: "",
      youtube: "",
      tiktok: "",
      whatsapp: "",
      resolvedUrl: "https://www.google.com/maps/place/Bengkel+Prima",
    });
  });

  it("partially sanitizes mixed valid and malformed AI fields while rejecting unsafe optional website input", async () => {
    await expect(
      autofillFromMapsHandler({
        mapsUrl: "https://maps.app.goo.gl/prima",
        website: "javascript:alert(1)",
      }),
    ).rejects.toThrow("URL website harus menggunakan http:// atau https:// yang valid dan aman.");

    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce({
        url: "https://www.google.com/maps/place/Bengkel+Prima",
        text: async () => '<html><meta property="og:title" content="Bengkel Prima"></html>',
      } as unknown as Response)
      .mockResolvedValueOnce({
        url: "https://bengkelprima.co.id",
        text: async () => "<p>Servis AC dan Tune Up</p>",
      } as unknown as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          choices: [
            {
              message: {
                tool_calls: [
                  {
                    function: {
                      arguments: JSON.stringify({
                        name: "Bengkel Prima",
                        address: 12345,
                        phone: "0341-555111",
                        services: ["Ganti Oli", 99, "Servis AC"],
                        benefits: "Tidak valid bukan array",
                        promo_title: "A".repeat(150),
                        promo_text: "Diskon 10%",
                      }),
                    },
                  },
                ],
              },
            },
          ],
        }),
      } as unknown as Response);

    const res = await autofillFromMapsHandler({
      mapsUrl: "https://maps.app.goo.gl/prima",
      website: "https://bengkelprima.co.id",
    });

    expect(res).toEqual({
      name: "Bengkel Prima",
      phone: "0341-555111",
      services: ["Ganti Oli", "Servis AC"],
      promo_text: "Diskon 10%",
      website: "https://bengkelprima.co.id",
      instagram: "",
      facebook: "",
      youtube: "",
      tiktok: "",
      whatsapp: "",
      resolvedUrl: "https://www.google.com/maps/place/Bengkel+Prima",
    });
  });
});
