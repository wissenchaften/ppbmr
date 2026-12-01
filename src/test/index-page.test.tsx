import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Route } from "@/routes/index";

const mockWorkshops = [
  {
    id: "w-1",
    slug: "bengkel-ac-jaya",
    name: "Bengkel AC Jaya",
    area: "Kota Malang",
    address: "Jl. Soekarno Hatta No. 10",
    lat: -7.9465,
    lng: 112.6156,
    phone: "0341-111222",
    whatsapp: "081234567890",
    hours: "Senin - Sabtu: 08.00 - 17.00",
    description: "Spesialis AC dingin dan kelistrikan",
    services: ["Servis AC Mobil", "Ganti Oli & Filter"],
    benefits: ["Garansi Servis", "Ruang Tunggu Ber-AC"],
    logo_url: null,
    maps_url: null,
    promo_title: "Diskon 20% Servis AC",
    promo_text: "Berlaku akhir pekan",
    is_active: true,
    sort_order: 1,
  },
  {
    id: "w-2",
    slug: "bengkel-body-batu",
    name: "Bengkel Body Batu",
    area: "Kota Batu",
    address: "Jl. Diponegoro No. 5",
    lat: -7.8712,
    lng: 112.5273,
    phone: "0341-333444",
    whatsapp: "081298765432",
    hours: "24 Jam",
    description: "Perbaikan bodi dan cat oven",
    services: ["Cat & Body Repair"],
    benefits: ["Free Wi-Fi"],
    logo_url: null,
    maps_url: null,
    promo_title: null,
    promo_text: null,
    is_active: true,
    sort_order: 2,
  },
];

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (opts: { component: unknown }) => ({
    options: opts,
    ...opts,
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

vi.mock("@/lib/analytics", () => ({
  trackEvent: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      if (table === "workshops") {
        return {
          select: () => ({
            order: () => ({
              order: async () => ({ data: mockWorkshops, error: null }),
            }),
          }),
        };
      }
      if (table === "articles") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                order: () => ({
                  limit: async () => ({ data: [], error: null }),
                }),
                then: (resolve: (val: { data: unknown[]; error: null }) => void) =>
                  resolve({ data: [], error: null }),
              }),
            }),
          }),
        };
      }
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: null, error: null }),
          }),
        }),
      };
    },
  },
}));

describe("Directory Index Filter & Search", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Pin Date to Sunday (Asia/Jakarta) so weekday-only schedules are deterministically closed.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-06T10:00:00+07:00"));
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition: vi.fn((success: PositionCallback) => {
          success({
            coords: { latitude: -7.95, longitude: 112.61 },
          } as GeolocationPosition);
        }),
      },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders unique filter controls without duplicates, filters search accurately, and allows disabling proximity sort", async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const IndexPage = Route.options.component as React.ComponentType;

    render(
      <QueryClientProvider client={queryClient}>
        <IndexPage />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getAllByText("Bengkel AC Jaya").length).toBeGreaterThanOrEqual(1);
    });

    // Ensure unified filter controls exist once (no mobile/desktop duplicates)
    expect(document.querySelectorAll("#filter-area").length).toBe(1);
    expect(document.querySelectorAll("#filter-service").length).toBe(1);
    expect(document.querySelectorAll("#filter-benefit").length).toBe(1);
    expect(document.querySelectorAll("#filter-sort").length).toBe(1);

    const searchInput = screen.getByLabelText("Cari nama bengkel, alamat, atau layanan");

    // Quick chip: Servis AC filters list and renders removable active filter pill
    const acChip = screen.getByRole("button", { name: "Servis AC" });
    fireEvent.click(acChip);
    expect(acChip.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getAllByText("Bengkel AC Jaya").length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText("Bengkel Body Batu")).toBeNull();

    const removeServicePill = screen.getByRole("button", {
      name: "Hapus filter Layanan: Servis AC",
    });
    fireEvent.click(removeServicePill);
    expect(screen.getAllByText("Bengkel Body Batu").length).toBeGreaterThanOrEqual(1);

    // Quick chip: Buka Sekarang filters strictly to workshops confirmed open now (24 Jam)
    const openNowChip = screen.getByRole("button", { name: /Buka Sekarang/i });
    fireEvent.click(openNowChip);
    expect(openNowChip.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getAllByText("Bengkel Body Batu").length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText("Bengkel AC Jaya")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Reset Semua/i }));
    expect(screen.getAllByText("Bengkel AC Jaya").length).toBeGreaterThanOrEqual(1);

    // Search by benefit keyword ("garansi")
    fireEvent.change(searchInput, { target: { value: "garansi" } });
    expect(screen.getAllByText("Bengkel AC Jaya").length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText("Bengkel Body Batu")).toBeNull();

    // Typing proximity keyword activates nearest sorting, and clicking "Matikan" turns it off cleanly
    fireEvent.change(searchInput, { target: { value: "bengkel terdekat" } });
    await waitFor(() => {
      expect(screen.getByText(/Lokasi aktif\. Daftar diurutkan/i)).toBeDefined();
    });

    fireEvent.click(screen.getByRole("button", { name: "Matikan" }));
    await waitFor(() => {
      expect(screen.queryByText(/Lokasi aktif\. Daftar diurutkan/i)).toBeNull();
    });
  });
});
