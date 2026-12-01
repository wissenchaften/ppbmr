import type { ComponentType, ReactElement, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Tables } from "@/integrations/supabase/types";
import { WorkshopManagement } from "@/components/admin/WorkshopManagement";
import { WorkshopApplicationPanel } from "@/components/dashboard/WorkshopApplicationPanel";
import { Route as DashboardRoute } from "@/routes/dashboard";

const mockWorkshopUpdateEq = vi.fn();
const mockWorkshopUpdate = vi.fn(() => ({ eq: mockWorkshopUpdateEq }));
const mockWorkshopInsert = vi.fn();
const mockApplicationInsert = vi.fn();
const mockToastSuccess = vi.fn();
const mockToastError = vi.fn();
const mockToastInfo = vi.fn();
let mockDashboardSearch = { section: "identity", sub: "list" };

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
    useSearch: () => mockDashboardSearch,
  }),
  Link: ({ children, to }: { children: ReactNode; to?: string }) => (
    <a href={to ?? "/"}>{children}</a>
  ),
}));

vi.mock("@tanstack/react-start", () => ({
  useServerFn: () => vi.fn(),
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
          update: mockWorkshopUpdate,
          insert: mockWorkshopInsert,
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
          insert: mockApplicationInsert,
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

function renderWithQuery(ui: ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

describe("Workshop & Application UI validation seams", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDashboardSearch = { section: "identity", sub: "list" };
    mockWorkshopUpdateEq.mockResolvedValue({ error: null });
    mockWorkshopInsert.mockResolvedValue({ error: null });
    mockApplicationInsert.mockResolvedValue({ error: null });
  });

  it("rejects blank workshop name in Owner Dashboard instead of silently falling back", async () => {
    const Dashboard = DashboardRoute.options.component as ComponentType;
    renderWithQuery(<Dashboard />);

    const nameInput = await screen.findByLabelText(/Nama Bengkel/i);
    fireEvent.change(nameInput, { target: { value: "   " } });

    const saveBtn = screen.getByRole("button", { name: /Simpan Perubahan/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalledWith("Nama bengkel minimal 2 karakter.");
      expect(nameInput.getAttribute("aria-invalid")).toBe("true");
      expect(screen.getByRole("alert").textContent).toBe("Nama bengkel minimal 2 karakter.");
    });
    expect(mockWorkshopUpdate).not.toHaveBeenCalled();

    fireEvent.change(nameInput, { target: { value: "Bengkel Baru Jaya" } });
    expect(nameInput.getAttribute("aria-invalid")).toBe("false");
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(mockWorkshopUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "Bengkel Baru Jaya",
          address: "Jl. Soekarno Hatta No. 99",
          whatsapp: "https://wa.me/6281234567890",
        }),
      );
    });
  });

  it("rejects invalid WhatsApp & unsafe social links in Owner Dashboard Services section", async () => {
    mockDashboardSearch = { section: "services", sub: "list" };
    const Dashboard = DashboardRoute.options.component as ComponentType;
    renderWithQuery(<Dashboard />);

    const waInput = await screen.findByLabelText(/WhatsApp Bengkel/i);
    fireEvent.change(waInput, { target: { value: "tidak-valid" } });

    fireEvent.click(screen.getByRole("button", { name: /Simpan Perubahan/i }));

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalledWith(
        "Nomor WhatsApp tidak valid (gunakan 8–15 digit angka).",
      );
      expect(waInput.getAttribute("aria-invalid")).toBe("true");
    });
    expect(mockWorkshopUpdate).not.toHaveBeenCalled();
  });

  it("validates WorkshopApplicationPanel before calling Supabase insert", async () => {
    renderWithQuery(
      <WorkshopApplicationPanel
        uid="550e8400-e29b-41d4-a716-446655440099"
        userEmail="member@ppbmr.id"
      />,
    );

    const nameInput = await screen.findByLabelText(/Nama Bengkel/i);
    const addrInput = screen.getByLabelText(/Alamat Lengkap/i);
    const phoneInput = screen.getByLabelText(/Nomor WhatsApp \/ Telepon/i);
    const mapsInput = screen.getByLabelText(/Link Google Maps/i);

    fireEvent.change(nameInput, { target: { value: "Bengkel Sejahtera" } });
    fireEvent.change(addrInput, { target: { value: "Jl. Raya Dieng No. 15" } });
    fireEvent.change(phoneInput, { target: { value: "123" } });
    fireEvent.change(mapsInput, { target: { value: "https://evil.com/maps" } });

    fireEvent.click(screen.getByRole("button", { name: /Kirim Pengajuan Bengkel/i }));

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalled();
      expect(phoneInput.getAttribute("aria-invalid")).toBe("true");
      expect(mapsInput.getAttribute("aria-invalid")).toBe("true");
    });
    expect(mockApplicationInsert).not.toHaveBeenCalled();

    fireEvent.change(phoneInput, { target: { value: "081234567890" } });
    fireEvent.change(mapsInput, { target: { value: "https://maps.app.goo.gl/sejahtera" } });
    fireEvent.click(screen.getByRole("button", { name: /Kirim Pengajuan Bengkel/i }));

    await waitFor(() => {
      expect(mockApplicationInsert).toHaveBeenCalledWith(
        expect.objectContaining({
          workshop_name: "Bengkel Sejahtera",
          address: "Jl. Raya Dieng No. 15",
          phone: "081234567890",
          maps_url: "https://maps.app.goo.gl/sejahtera",
        }),
      );
    });
  });

  it("validates Admin WorkshopManagement dialog before calling Supabase insert", async () => {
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

    const nameInput = await screen.findByLabelText(/Nama Bengkel/i);
    const addrInput = screen.getByLabelText(/Alamat Lengkap/i);
    const waInput = screen.getByLabelText(/WhatsApp/i);

    fireEvent.change(nameInput, { target: { value: "Bengkel Baru Admin" } });
    fireEvent.change(addrInput, { target: { value: "Jl. Letjen Sutoyo No. 8" } });
    fireEvent.change(waInput, { target: { value: "bukan-angka" } });

    fireEvent.click(screen.getByRole("button", { name: /Simpan Bengkel/i }));

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalledWith(
        "Nomor WhatsApp tidak valid (gunakan 8–15 digit angka).",
      );
      expect(waInput.getAttribute("aria-invalid")).toBe("true");
    });
    expect(mockWorkshopInsert).not.toHaveBeenCalled();

    fireEvent.change(waInput, { target: { value: "0812-3456-7890" } });
    fireEvent.click(screen.getByRole("button", { name: /Simpan Bengkel/i }));

    await waitFor(() => {
      expect(mockWorkshopInsert).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "Bengkel Baru Admin",
          slug: "bengkel-baru-admin",
          whatsapp: "https://wa.me/6281234567890",
        }),
      );
    });
  });
});
