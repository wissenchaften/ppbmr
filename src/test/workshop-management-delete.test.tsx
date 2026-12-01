import { describe, it, expect, vi, beforeEach } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Tables } from "@/integrations/supabase/types";
import { WorkshopManagement } from "@/components/admin/WorkshopManagement";

const mockDeleteEq = vi.fn();
const mockDelete = vi.fn(() => ({ eq: mockDeleteEq }));
const mockToastSuccess = vi.fn();
const mockToastError = vi.fn();

const sampleWorkshop: Tables<"workshops"> = {
  id: "ws-1",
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
  owner_id: "user-1",
  is_active: true,
  sort_order: 1,
  created_at: "2026-11-01T00:00:00Z",
};

vi.mock("@tanstack/react-start", () => ({
  useServerFn: () => vi.fn(),
}));

vi.mock("@/lib/autofill.functions", () => ({
  resolveMapsLink: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: {
    success: (...args: unknown[]) => mockToastSuccess(...args),
    error: (...args: unknown[]) => mockToastError(...args),
  },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      if (table === "workshops") {
        return {
          select: () => ({
            order: () => ({
              order: async () => ({ data: [sampleWorkshop], error: null }),
            }),
          }),
          delete: mockDelete,
        };
      }
      if (table === "profiles") {
        return {
          select: async () => ({ data: [{ id: "user-1", email: "owner@ppbmr.id" }], error: null }),
        };
      }
      return {
        select: async () => ({ data: [], error: null }),
      };
    },
  },
}));

describe("WorkshopManagement deletion flow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDeleteEq.mockResolvedValue({ error: null });
  });

  it("warns about linked applications and invalidates application caches on delete", async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    render(
      <QueryClientProvider client={queryClient}>
        <WorkshopManagement
          activeSub="directory"
          onSubChange={vi.fn()}
          pendingApplicationsCount={0}
          unassignedCount={0}
        />
      </QueryClientProvider>,
    );

    const deleteButtons = await screen.findAllByRole("button", {
      name: "Hapus bengkel Bengkel Maju Jaya",
    });
    fireEvent.click(deleteButtons[0]!);

    expect(
      await screen.findByText(/beserta seluruh artikel dan riwayat pengajuan yang terhubung/i),
    ).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "Ya, Hapus Permanen" }));

    await waitFor(() => {
      expect(mockDelete).toHaveBeenCalledTimes(1);
      expect(mockDeleteEq).toHaveBeenCalledWith("id", "ws-1");
    });

    expect(mockToastSuccess).toHaveBeenCalledWith('Bengkel "Bengkel Maju Jaya" berhasil dihapus.');

    const invalidatedKeys = invalidateSpy.mock.calls.map((call) => call[0]?.queryKey);
    expect(invalidatedKeys).toContainEqual(["admin-workshop-applications"]);
    expect(invalidatedKeys).toContainEqual(["admin-workshop-applications-pending-count"]);
    expect(invalidatedKeys).toContainEqual(["admin-overview-pending-apps"]);
    expect(invalidatedKeys).toContainEqual(["my-workshop-applications"]);
    expect(invalidatedKeys).toContainEqual(["my-workshops"]);
    expect(invalidatedKeys).toContainEqual(["admin-workshops-full"]);
    expect(invalidatedKeys).toContainEqual(["admin-kpi-stats"]);
  });
});
