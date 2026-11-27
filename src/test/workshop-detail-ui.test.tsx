import type { ReactNode } from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Route } from "@/routes/bengkel.$slug";

const mockMainWorkshop = {
  id: "w-1",
  slug: "bengkel-andalan",
  name: "Bengkel Andalan Malang",
  area: "Kota Malang",
  address: "Jl. Ijen No. 45",
  lat: -7.977,
  lng: 112.624,
  phone: "0341-555111",
  whatsapp: "081234567890",
  hours: "24 Jam (Layanan Panggilan Darurat)",
  description: "Spesialis mesin injeksi dan kelistrikan bergaransi",
  services: ["Tune Up Mesin", "Servis AC Mobil"],
  benefits: ["Garansi Servis", "Ruang Tunggu Ber-AC", "Free Wi-Fi"],
  logo_url: null,
  maps_url: "https://maps.app.goo.gl/andalan",
  organization_profile: "Anggota resmi PPBMR sejak 2021",
  profile_article: "Kami melayani perawatan berkala dengan standar diagnostik komputer.",
  promo_title: null,
  promo_text: null,
  owner_id: null,
  is_active: true,
  sort_order: 1,
  website: null,
  instagram: null,
  facebook: null,
  youtube: null,
  tiktok: null,
  created_at: "2026-01-01T00:00:00Z",
};

const mockOtherWorkshops = [
  {
    id: "w-2",
    slug: "bengkel-sahabat",
    name: "Bengkel Sahabat Batu",
    area: "Kota Malang",
    address: "Jl. Bandung No. 10",
    lat: -7.96,
    lng: 112.62,
    logo_url: null,
    services: ["Ganti Oli & Filter", "Spooring & Balancing"],
    promo_title: "Gratis Cek Kaki-kaki",
    is_active: true,
  },
];

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (opts: { component: unknown }) => ({
    options: opts,
    ...opts,
    useParams: () => ({ slug: "bengkel-andalan" }),
  }),
  Link: ({
    children,
    params,
    className,
    to,
  }: {
    children: ReactNode;
    params?: { slug?: string; id?: string };
    className?: string;
    to?: string;
  }) => {
    const href = params?.slug
      ? `/bengkel/${params.slug}`
      : params?.id
        ? `/artikel/${params.id}`
        : (to ?? "/");
    return (
      <a href={href} className={className}>
        {children}
      </a>
    );
  },
}));

const mockUseAuth = vi.fn(() => ({
  session: null,
}));

vi.mock("@/lib/auth", () => ({
  useAuth: () => mockUseAuth(),
}));

vi.mock("@/lib/analytics", () => ({
  trackEvent: vi.fn(),
}));

let currentMainWorkshop = { ...mockMainWorkshop };

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      if (table === "workshops") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: currentMainWorkshop, error: null }),
            }),
            neq: async () => ({ data: mockOtherWorkshops, error: null }),
          }),
        };
      }
      if (table === "articles") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                order: async () => ({ data: [], error: null }),
              }),
            }),
          }),
        };
      }
      return {
        select: async () => ({ data: [], error: null }),
      };
    },
  },
}));

describe("WorkshopDetailPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentMainWorkshop = { ...mockMainWorkshop };
    mockUseAuth.mockReturnValue({ session: null });
  });

  it("renders USP hero highlights, interactive service WhatsApp links, and related workshops without consultation form", async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const WorkshopPage = Route.options.component as React.ComponentType;

    render(
      <QueryClientProvider client={queryClient}>
        <WorkshopPage />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Bengkel Andalan Malang" })).toBeDefined();
    });

    expect(screen.getByText("Buka 24 Jam")).toBeDefined();
    expect(screen.getAllByText("Garansi Servis").length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText("Konsultasi & Booking Servis Cepat")).toBeNull();
    expect(screen.queryByLabelText("Merk & Tahun Mobil")).toBeNull();

    // Interactive service pill updates selection and WhatsApp direct inquiry link
    const serviceBtn = screen.getByRole("button", { name: "Servis AC Mobil" });
    fireEvent.click(serviceBtn);
    expect(serviceBtn.getAttribute("aria-pressed")).toBe("true");

    const directWaLink = screen.getByRole("link", { name: /Tanya Layanan Ini/i });
    expect(decodeURIComponent(directWaLink.getAttribute("href") ?? "")).toContain(
      "Servis AC Mobil",
    );

    // Related workshops section renders nearby alternative
    await waitFor(() => {
      expect(screen.getByText("Bengkel Sahabat Batu")).toBeDefined();
    });
    expect(screen.getByText("Gratis Cek Kaki-kaki")).toBeDefined();
  });

  it("hides inactive workshops from non-owner public visitors", async () => {
    currentMainWorkshop = { ...mockMainWorkshop, is_active: false };
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const WorkshopPage = Route.options.component as React.ComponentType;

    render(
      <QueryClientProvider client={queryClient}>
        <WorkshopPage />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Bengkel Tidak Ditemukan" })).toBeDefined();
    });
  });
});
