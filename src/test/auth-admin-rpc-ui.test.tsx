import type { ComponentType, ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

if (typeof Element !== "undefined" && !Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = function () {};
}

const mockSignInWithPassword = vi.fn();
const mockSignUp = vi.fn();
const mockResetPasswordForEmail = vi.fn();
const mockUpdateUser = vi.fn();
const mockUpsertSiteSettings = vi.fn();
const mockRpc = vi.fn();
const mockToastSuccess = vi.fn();
const mockToastError = vi.fn();
let mockAuthSearch: { mode?: "in" | "up" | "forgot" | "reset" } = { mode: "up" };

const VALID_UUID_1 = "550e8400-e29b-41d4-a716-446655440001";
const VALID_UUID_2 = "550e8400-e29b-41d4-a716-446655440002";

let mockApplicationsData = [
  {
    id: "bad-app-id",
    applicant_id: VALID_UUID_2,
    workshop_name: "Bengkel Uji",
    area: "Kota Malang",
    address: "Jl. Ijen No. 1",
    phone: "081234567890",
    maps_url: null,
    lat: 95,
    lng: 112.6,
    notes: null,
    status: "pending",
    admin_note: null,
    created_at: "2026-11-01T00:00:00Z",
  },
];

let mockOwnerWorkshopsData = [
  {
    id: "bad-ws-id",
    name: "Bengkel Uji",
    area: "Kota Malang",
    owner_id: null,
    sort_order: 1,
  },
];

let mockUsersData = [
  {
    id: "bad-user-id",
    full_name: "Anggota Uji",
    email: "anggota@ppbmr.id",
    created_at: "2026-11-01T00:00:00Z",
  },
];

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (opts: { component: ComponentType }) => ({
    options: opts,
    ...opts,
    useSearch: () => mockAuthSearch,
  }),
  useNavigate: () => vi.fn(),
}));

vi.mock("@tanstack/react-start", () => ({
  useServerFn: () => vi.fn(),
}));

vi.mock("@/lib/autofill.functions", () => ({
  resolveMapsLink: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  useAuth: () => ({
    session: { user: { id: VALID_UUID_1, email: "admin@ppbmr.id" } },
    loading: false,
    isAdmin: true,
  }),
}));

vi.mock("sonner", () => ({
  toast: {
    success: (...args: unknown[]) => mockToastSuccess(...args),
    error: (...args: unknown[]) => mockToastError(...args),
    info: vi.fn(),
  },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: vi.fn() } } }),
      signInWithPassword: (...args: unknown[]) => mockSignInWithPassword(...args),
      signUp: (...args: unknown[]) => mockSignUp(...args),
      resetPasswordForEmail: (...args: unknown[]) => mockResetPasswordForEmail(...args),
      updateUser: (...args: unknown[]) => mockUpdateUser(...args),
      signInWithOAuth: vi.fn(),
    },
    rpc: (...args: unknown[]) => mockRpc(...args),
    from: (table: string) => {
      if (table === "site_settings") {
        return {
          select: async () => ({
            data: [{ key: "secretariat_whatsapp", value: "6285103472727" }],
            error: null,
          }),
          upsert: mockUpsertSiteSettings,
        };
      }
      if (table === "workshop_applications") {
        return {
          select: () => ({
            order: async () => ({ data: mockApplicationsData, error: null }),
          }),
        };
      }
      if (table === "workshops") {
        return {
          select: () => ({
            order: async () => ({ data: mockOwnerWorkshopsData, error: null }),
          }),
        };
      }
      if (table === "profiles") {
        return {
          select: () => {
            const p = Promise.resolve({ data: mockUsersData, error: null });
            return Object.assign(p, {
              order: async () => ({ data: mockUsersData, error: null }),
            });
          },
        };
      }
      if (table === "user_roles") {
        return {
          select: async () => ({ data: [], error: null }),
        };
      }
      return {
        select: async () => ({ data: [], error: null }),
      };
    },
  },
}));

import { Route as AuthRoute } from "@/routes/auth";
import { AccountPasswordSection } from "@/components/dashboard/AccountPasswordSection";
import { SiteSettingsManagement } from "@/components/admin/SiteSettingsManagement";
import { WorkshopApplications } from "@/components/admin/WorkshopApplications";
import { WorkshopOwners } from "@/components/admin/WorkshopOwners";
import { UserAccessManagement } from "@/components/admin/UserAccessManagement";

function renderWithQuery(ui: ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

describe("Auth, Password, Site Settings & Admin RPC UI validation seams", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthSearch = { mode: "up" };
    mockSignUp.mockResolvedValue({ error: null });
    mockSignInWithPassword.mockResolvedValue({ error: null });
    mockUpdateUser.mockResolvedValue({ error: null });
    mockUpsertSiteSettings.mockResolvedValue({ error: null });
    mockRpc.mockResolvedValue({ error: null });
    mockApplicationsData = [
      {
        id: "bad-app-id",
        applicant_id: VALID_UUID_2,
        workshop_name: "Bengkel Uji",
        area: "Kota Malang",
        address: "Jl. Ijen No. 1",
        phone: "081234567890",
        maps_url: null,
        lat: 95,
        lng: 112.6,
        notes: null,
        status: "pending",
        admin_note: null,
        created_at: "2026-11-01T00:00:00Z",
      },
    ];
    mockOwnerWorkshopsData = [
      {
        id: "bad-ws-id",
        name: "Bengkel Uji",
        area: "Kota Malang",
        owner_id: null,
        sort_order: 1,
      },
    ];
    mockUsersData = [
      {
        id: "bad-user-id",
        full_name: "Anggota Uji",
        email: "anggota@ppbmr.id",
        created_at: "2026-11-01T00:00:00Z",
      },
    ];
  });

  it("validates AuthPage register form with Indonesian messages before calling Supabase Auth", async () => {
    const AuthPage = AuthRoute.options.component as ComponentType;
    render(<AuthPage />);

    const nameInput = screen.getByLabelText(/Nama/i);
    const emailInput = screen.getByLabelText(/Email/i);
    const passwordInput = screen.getByLabelText(/Kata sandi/i);

    fireEvent.change(nameInput, { target: { value: "A" } });
    fireEvent.change(emailInput, { target: { value: "bukan-email" } });
    fireEvent.change(passwordInput, { target: { value: "123" } });
    fireEvent.click(screen.getByRole("button", { name: /^Daftar$/i }));

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalled();
      expect(nameInput.getAttribute("aria-invalid")).toBe("true");
      expect(emailInput.getAttribute("aria-invalid")).toBe("true");
      expect(passwordInput.getAttribute("aria-invalid")).toBe("true");
    });
    expect(mockSignUp).not.toHaveBeenCalled();

    fireEvent.change(nameInput, { target: { value: "  Budi Santoso  " } });
    fireEvent.change(emailInput, { target: { value: "  Budi@PPBMR.ID " } });
    fireEvent.change(passwordInput, { target: { value: "secret123" } });
    fireEvent.click(screen.getByRole("button", { name: /^Daftar$/i }));

    await waitFor(() => {
      expect(mockSignUp).toHaveBeenCalledWith(
        expect.objectContaining({
          email: "budi@ppbmr.id",
          password: "secret123",
          options: expect.objectContaining({
            data: { full_name: "Budi Santoso" },
          }),
        }),
      );
    });
  });

  it("validates AccountPasswordSection password length and confirmation before updateUser", async () => {
    render(<AccountPasswordSection userEmail="owner@ppbmr.id" roleLabel="Pemilik Bengkel" />);

    const newPwdInput = screen.getByLabelText("Kata Sandi Baru");
    const confirmInput = screen.getByLabelText("Konfirmasi Kata Sandi Baru");

    fireEvent.change(newPwdInput, { target: { value: "abcdef" } });
    fireEvent.change(confirmInput, { target: { value: "different" } });
    fireEvent.click(screen.getByRole("button", { name: /Perbarui Kata Sandi/i }));

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalledWith("Konfirmasi kata sandi tidak cocok.");
      expect(confirmInput.getAttribute("aria-invalid")).toBe("true");
    });
    expect(mockUpdateUser).not.toHaveBeenCalled();

    fireEvent.change(confirmInput, { target: { value: "abcdef" } });
    fireEvent.click(screen.getByRole("button", { name: /Perbarui Kata Sandi/i }));

    await waitFor(() => {
      expect(mockUpdateUser).toHaveBeenCalledWith({ password: "abcdef" });
    });
  });

  it("validates SiteSettingsManagement WhatsApp 8-15 digit bounds before upsert", async () => {
    renderWithQuery(<SiteSettingsManagement />);

    const waInput = await screen.findByLabelText(/Nomor WhatsApp Sekretariat/i);
    fireEvent.change(waInput, { target: { value: "628123456789012345" } });
    fireEvent.click(screen.getByRole("button", { name: /Simpan Pengaturan/i }));

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalledWith(
        "Nomor WhatsApp tidak valid (gunakan 8–15 digit angka).",
      );
      expect(waInput.getAttribute("aria-invalid")).toBe("true");
    });
    expect(mockUpsertSiteSettings).not.toHaveBeenCalled();

    fireEvent.change(waInput, { target: { value: "0812-3456-7890" } });
    fireEvent.click(screen.getByRole("button", { name: /Simpan Pengaturan/i }));

    await waitFor(() => {
      expect(mockUpsertSiteSettings).toHaveBeenCalledWith(
        expect.objectContaining({
          key: "secretariat_whatsapp",
          value: "6281234567890",
        }),
      );
    });
  });

  it("validates RPC parameters in WorkshopApplications, WorkshopOwners, and UserAccessManagement", async () => {
    const { unmount: unmountApps } = renderWithQuery(<WorkshopApplications />);
    const approveBtn = await screen.findByRole("button", { name: /Setujui & Aktifkan/i });
    fireEvent.click(approveBtn);

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalled();
    });
    expect(mockRpc).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /Tolak Pengajuan/i }));
    const noteArea = screen.getByLabelText(/Catatan Keputusan/i);
    await waitFor(() => {
      expect(noteArea.getAttribute("aria-invalid")).toBe("true");
      expect(screen.getByRole("alert").textContent).toMatch(/Harap isi catatan alasan penolakan/i);
    });
    unmountApps();

    mockToastError.mockClear();
    const { unmount: unmountOwners } = renderWithQuery(<WorkshopOwners />);
    const ownerInput = await screen.findByRole("combobox");
    expect(ownerInput).toBeDefined();
    // Pick valid email from dropdown by clicking combobox or setting via trigger if needed:
    fireEvent.click(ownerInput);
    const optionBtn = await screen.findByText(/anggota@ppbmr.id/i);
    fireEvent.click(optionBtn);
    const saveOwnerBtn = screen.getByRole("button", { name: /^Simpan$/i });
    fireEvent.click(saveOwnerBtn);

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalledWith("ID harus berupa UUID yang valid.");
    });
    expect(mockRpc).not.toHaveBeenCalled();
    unmountOwners();

    mockToastError.mockClear();
    renderWithQuery(<UserAccessManagement />);
    const grantButtons = await screen.findAllByRole("button", { name: /Jadikan Admin/i });
    fireEvent.click(grantButtons[0]!);
    const confirmBtn = await screen.findByRole("button", { name: /Ya, Jadikan Admin/i });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalledWith("ID harus berupa UUID yang valid.");
    });
    expect(mockRpc).not.toHaveBeenCalled();
  });
});
