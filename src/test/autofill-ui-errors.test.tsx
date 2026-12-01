import type { ComponentType } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Tables } from "@/integrations/supabase/types";
import { WorkshopManagement } from "@/components/admin/WorkshopManagement";
import { WorkshopApplicationPanel } from "@/components/dashboard/WorkshopApplicationPanel";
import { Route as DashboardRoute } from "@/routes/dashboard";

const mockRunServerFn = vi.fn();
const mockToastSuccess = vi.fn();
const mockToastError = vi.fn();
const mockToastInfo = vi.fn();

if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

const sampleWorkshop: Tables<"workshops"> = {
  id: "550e8400-e29b-41d4-a716-446655440001",
  slug: "bengkel-maju-jaya",
  name: "Bengkel Maju Jaya",
  address: "Jl. Soekarno Hatta No. 99",
  area: "Kota Malang",
  lat: -7.95,
  lng: 112.61,
  phone: "081234567890",
  whatsapp: "https://wa.me/6281234567890",
  hours: "08.00-17.00",
  services: ["Tune Up"],
  benefits: [],
  description: null,
  organization_profile: null,
  profile_article: null,
  promo_title: null,
  promo_text: null,
  logo_url: null,
  maps_url: "https://maps.app.goo.gl/test",
  website: null,
  instagram: null,
  facebook: null,
  youtube: null,
  tiktok: null,
  owner_id: "550e8400-e29b-41d4-a716-446655440099",
  is_active: true,
  sort_order: 1,
  created_at: "2026-11-01T00:00:00Z",
};

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (opts: { component: ComponentType }) => ({
    options: opts,
    ...opts,
    useNavigate: () => vi.fn(),
    useSearch: () => ({ section: "identity", sub: "list" }),
  }),
  Link: ({ children, to }: { children: React.ReactNode; to?: string }) => (
    <a href={to ?? "/"}>{children}</a>
  ),
}));

vi.mock("@tanstack/react-start", () => ({
  useServerFn: () => mockRunServerFn,
}));

vi.mock("@/lib/autofill.functions", () => ({
  resolveMapsLink: vi.fn(),
  autofillFromMaps: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  useAuth: () => ({
    session: { user: { id: "550e8400-e29b-41d4-a716-446655440099", email: "owner@ppbmr.id" } },
    loading: false,
    isAdmin: false,
  }),
}));

vi.mock("sonner", () => ({
  toast: {
    success: (...args: unknown[]) => mockToastSuccess(...args),
    error: (...args: unknown[]) => mockToastError(...args),
    info: (...args: unknown[]) => mockToastInfo(...args),
  },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      if (table === "workshops") {
        return {
          select: () => ({
            eq: async () => ({ data: [sampleWorkshop], error: null }),
            order: () => ({
              order: async () => ({ data: [sampleWorkshop], error: null }),
            }),
          }),
        };
      }
      if (table === "articles") {
        return {
          select: () => ({
            eq: () => ({
              order: async () => ({ data: [], error: null }),
            }),
          }),
        };
      }
      if (table === "workshop_applications") {
        return {
          select: () => ({
            eq: () => ({
              order: async () => ({ data: [], error: null }),
            }),
          }),
        };
      }
      if (table === "profiles") {
        return {
          select: async () => ({
            data: [{ id: "550e8400-e29b-41d4-a716-446655440099", email: "owner@ppbmr.id" }],
            error: null,
          }),
        };
      }
      return {
        select: async () => ({ data: [], error: null }),
      };
    },
  },
}));

function renderWithQuery(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

describe("Autofill & Maps resolution UI error surfacing", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows validation error and server error details in Admin WorkshopManagement", async () => {
    renderWithQuery(
      <WorkshopManagement
        activeSub="directory"
        onSubChange={vi.fn()}
        pendingApplicationsCount={0}
        unassignedCount={0}
      />,
    );

    const addButton = await screen.findByRole("button", { name: /Tambah Bengkel/i });
    fireEvent.click(addButton);

    const mapsInput = await screen.findByLabelText(/Link Google Maps/i);
    fireEvent.change(mapsInput, { target: { value: "https://evil.com/maps" } });
    fireEvent.click(screen.getByRole("button", { name: /Deteksi Titik/i }));

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalledWith(
        "Tautan harus berasal dari domain resmi Google Maps.",
      );
      expect(mapsInput.getAttribute("aria-invalid")).toBe("true");
      expect(screen.getByRole("alert").textContent).toBe(
        "Tautan harus berasal dari domain resmi Google Maps.",
      );
    });
    expect(mockRunServerFn).not.toHaveBeenCalled();

    mockRunServerFn.mockRejectedValueOnce(new Error("Tautan pendek gagal dijangkau."));
    fireEvent.change(mapsInput, { target: { value: "https://maps.app.goo.gl/short123" } });
    expect(mapsInput.getAttribute("aria-invalid")).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: /Deteksi Titik/i }));

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalledWith("Tautan pendek gagal dijangkau.");
      expect(screen.getByRole("alert").textContent).toBe("Tautan pendek gagal dijangkau.");
    });
  });

  it("shows validation error and server error details in WorkshopApplicationPanel", async () => {
    renderWithQuery(
      <WorkshopApplicationPanel
        uid="550e8400-e29b-41d4-a716-446655440099"
        userEmail="member@ppbmr.id"
      />,
    );

    const mapsInput = await screen.findByLabelText(/Link Google Maps/i);
    fireEvent.change(mapsInput, { target: { value: "javascript:alert(1)" } });
    fireEvent.click(screen.getByRole("button", { name: /Cek Titik/i }));

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalledWith(
        "Tautan harus berasal dari domain resmi Google Maps.",
      );
      expect(mapsInput.getAttribute("aria-invalid")).toBe("true");
      expect(screen.getByRole("alert").textContent).toBe(
        "Tautan harus berasal dari domain resmi Google Maps.",
      );
    });
    expect(mockRunServerFn).not.toHaveBeenCalled();

    mockRunServerFn.mockRejectedValueOnce(new Error("Layanan resolusi Maps sedang sibuk."));
    fireEvent.change(mapsInput, { target: { value: "https://maps.app.goo.gl/short456" } });
    expect(mapsInput.getAttribute("aria-invalid")).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: /Cek Titik/i }));

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalledWith("Layanan resolusi Maps sedang sibuk.");
      expect(screen.getByRole("alert").textContent).toBe("Layanan resolusi Maps sedang sibuk.");
    });
  });

  it("shows validation error and server error details in Owner Dashboard", async () => {
    const Dashboard = DashboardRoute.options.component as ComponentType;
    renderWithQuery(<Dashboard />);

    const mapsInput = await screen.findByLabelText(/Link Google Maps/i);
    fireEvent.change(mapsInput, { target: { value: "https://evil.com/maps" } });
    fireEvent.click(screen.getByRole("button", { name: /Cek Titik Lokasi/i }));

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalledWith(
        "Tautan harus berasal dari domain resmi Google Maps.",
      );
      expect(mapsInput.getAttribute("aria-invalid")).toBe("true");
      expect(screen.getByRole("alert").textContent).toBe(
        "Tautan harus berasal dari domain resmi Google Maps.",
      );
    });
    expect(mockRunServerFn).not.toHaveBeenCalled();

    mockRunServerFn.mockRejectedValueOnce(new Error("Timeout memeriksa tautan Google Maps."));
    fireEvent.change(mapsInput, { target: { value: "https://maps.app.goo.gl/short789" } });
    expect(mapsInput.getAttribute("aria-invalid")).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: /Cek Titik Lokasi/i }));

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalledWith("Timeout memeriksa tautan Google Maps.");
      expect(screen.getByRole("alert").textContent).toBe("Timeout memeriksa tautan Google Maps.");
    });

    // Trigger AI Autofill with invalid Maps URL (rejected client-side before server call)
    mockToastError.mockClear();
    mockRunServerFn.mockClear();
    fireEvent.change(mapsInput, { target: { value: "https://evil.com/maps" } });
    fireEvent.click(screen.getByRole("button", { name: /Isi Otomatis \(AI\)/i }));
    const overwriteInvalidBtn = screen.queryByRole("button", { name: /Perbarui Semua/i });
    if (overwriteInvalidBtn) {
      fireEvent.click(overwriteInvalidBtn);
    }

    expect(mockToastError).toHaveBeenCalledWith(
      "Tautan harus berasal dari domain resmi Google Maps.",
    );
    expect(mockRunServerFn).not.toHaveBeenCalled();

    // Trigger AI Autofill with valid Maps URL and surface gateway error
    mockRunServerFn.mockRejectedValueOnce(new Error("Kuota AI habis."));
    fireEvent.change(mapsInput, { target: { value: "https://maps.app.goo.gl/short789" } });
    fireEvent.click(screen.getByRole("button", { name: /Isi Otomatis \(AI\)/i }));
    const overwriteValidBtn = screen.queryByRole("button", { name: /Perbarui Semua/i });
    if (overwriteValidBtn) {
      fireEvent.click(overwriteValidBtn);
    }

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalledWith("Kuota AI habis.");
    });
  });
});
