import type { ComponentType, ReactElement, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";

if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

const mockNavigate = vi.fn();
const mockSignInWithPassword = vi.fn();
const mockSignUp = vi.fn();
const mockResend = vi.fn();
const mockResetPasswordForEmail = vi.fn();
const mockUpdateUser = vi.fn();
const mockSignInWithOAuth = vi.fn();
const mockClearPasswordRecovery = vi.fn();
const mockToastSuccess = vi.fn();
const mockToastError = vi.fn();

let mockAuthSearch: {
  mode?: "in" | "up" | "forgot" | "reset";
  verified?: boolean;
  section?: string;
} = {
  mode: "in",
};
let mockAuthState: {
  session: {
    user: {
      id: string;
      email: string;
      app_metadata?: Record<string, unknown>;
      identities?: Array<{ provider?: string }>;
    };
  } | null;
  loading: boolean;
  isAdmin: boolean;
  isMember: boolean;
  passwordRecovery: boolean;
} = {
  session: null,
  loading: false,
  isAdmin: false,
  isMember: false,
  passwordRecovery: false,
};

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (opts: { component: ComponentType }) => ({
    options: opts,
    ...opts,
    useSearch: () => mockAuthSearch,
    useNavigate: () => mockNavigate,
  }),
  useNavigate: () => mockNavigate,
  Link: ({
    children,
    to,
    activeProps: _activeProps,
    activeOptions: _activeOptions,
    ...rest
  }: {
    children: ReactNode;
    to: string;
    activeProps?: unknown;
    activeOptions?: unknown;
    className?: string;
    onClick?: () => void;
  }) => (
    <a href={to} {...rest}>
      {children}
    </a>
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
    ...mockAuthState,
    clearPasswordRecovery: mockClearPasswordRecovery,
    refresh: vi.fn(),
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
      resend: (...args: unknown[]) => mockResend(...args),
      resetPasswordForEmail: (...args: unknown[]) => mockResetPasswordForEmail(...args),
      updateUser: (...args: unknown[]) => mockUpdateUser(...args),
      signInWithOAuth: (...args: unknown[]) => mockSignInWithOAuth(...args),
      signOut: vi.fn(),
    },
    from: () => ({
      select: () => ({
        eq: () => {
          const p = Promise.resolve({ data: [], error: null });
          return Object.assign(p, {
            order: async () => ({ data: [], error: null }),
          });
        },
      }),
    }),
  },
}));

import { Route as AuthRoute } from "@/routes/auth";
import { Route as AkunRoute } from "@/routes/akun";
import { Route as DashboardRoute } from "@/routes/dashboard";
import { SiteHeader } from "@/components/SiteHeader";

function renderWithQuery(ui: ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe("Auth workflow bug regressions & regular user password management", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthSearch = { mode: "in" };
    mockAuthState = {
      session: null,
      loading: false,
      isAdmin: false,
      isMember: false,
      passwordRecovery: false,
    };
    mockSignInWithPassword.mockReset();
    mockSignUp.mockReset();
    mockResend.mockReset();
    mockResetPasswordForEmail.mockReset();
    mockUpdateUser.mockReset();
    mockSignInWithOAuth.mockReset();

    mockSignInWithPassword.mockResolvedValue({ error: null });
    mockSignUp.mockResolvedValue({
      data: { user: { id: "u1", identities: [{ id: "id-1" }] }, session: null },
      error: null,
    });
    mockResend.mockResolvedValue({ error: null });
    mockResetPasswordForEmail.mockResolvedValue({ error: null });
    mockUpdateUser.mockResolvedValue({ error: null });
    mockSignInWithOAuth.mockResolvedValue({ error: null });
    window.history.replaceState({}, "", "/auth");
  });

  it("translates invalid credentials, supports resend confirmation, and recovers busy on network error", async () => {
    const AuthPage = AuthRoute.options.component as ComponentType;
    render(<AuthPage />);

    const emailInput = screen.getByLabelText(/Email/i);
    const passwordInput = screen.getByLabelText(/Kata sandi/i);
    const submitBtn = screen.getByRole("button", { name: /^Masuk$/i }) as HTMLButtonElement;

    mockSignInWithPassword.mockRejectedValueOnce(new Error("Failed to fetch"));
    fireEvent.change(emailInput, { target: { value: "warga@ppbmr.id" } });
    fireEvent.change(passwordInput, { target: { value: "secret123" } });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalledWith(
        expect.stringMatching(/Gagal terhubung ke server autentikasi/i),
      );
      expect(submitBtn.disabled).toBe(false);
    });

    mockSignInWithPassword.mockResolvedValueOnce({
      error: { message: "Email not confirmed" },
    });

    fireEvent.click(submitBtn);

    const resendBtn = await screen.findByRole("button", {
      name: /Kirim Ulang Email Konfirmasi/i,
    });
    expect(mockToastError).toHaveBeenCalledWith(
      expect.stringMatching(/Email Anda belum dikonfirmasi/i),
    );

    fireEvent.click(resendBtn);
    await waitFor(() => {
      expect(mockResend).toHaveBeenCalledWith({
        type: "signup",
        email: "warga@ppbmr.id",
        options: { emailRedirectTo: `${window.location.origin}/auth?verified=1` },
      });
    });
    expect(await screen.findByRole("heading", { name: /Cek Email Anda/i })).toBeDefined();
  });

  it("rejects duplicate email signUp (identities: []) and handles auto-confirm session properly", async () => {
    mockAuthSearch = { mode: "up" };
    const AuthPage = AuthRoute.options.component as ComponentType;
    render(<AuthPage />);

    const nameInput = screen.getByLabelText(/Nama/i);
    const emailInput = screen.getByLabelText(/Email/i);
    const passwordInput = screen.getByLabelText(/Kata sandi/i);
    const registerBtn = screen.getByRole("button", { name: /^Daftar$/i });

    mockSignUp.mockResolvedValueOnce({
      data: { user: { id: "u1", identities: [] }, session: null },
      error: null,
    });

    fireEvent.change(nameInput, { target: { value: "Budi Santoso" } });
    fireEvent.change(emailInput, { target: { value: "existing@ppbmr.id" } });
    fireEvent.change(passwordInput, { target: { value: "secret123" } });
    fireEvent.click(registerBtn);

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalledWith(
        expect.stringMatching(/Email ini sudah terdaftar/i),
      );
      expect(emailInput.getAttribute("aria-invalid")).toBe("true");
    });
    expect(mockToastSuccess).not.toHaveBeenCalled();

    mockSignUp.mockResolvedValueOnce({
      data: {
        user: { id: "u2", identities: [{ id: "id-2" }] },
        session: { access_token: "tok" },
      },
      error: null,
    });

    fireEvent.change(emailInput, { target: { value: "baru@ppbmr.id" } });
    fireEvent.click(registerBtn);

    await waitFor(() => {
      expect(mockToastSuccess).toHaveBeenCalledWith("Akun berhasil dibuat dan Anda sudah masuk.");
    });
  });

  it("surfaces URL callback errors, clears passwords on mode switch, and guards PASSWORD_RECOVERY", async () => {
    window.history.replaceState(
      {},
      "",
      "/auth?error=access_denied&error_description=Email+link+is+invalid+or+has+expired",
    );

    const AuthPage = AuthRoute.options.component as ComponentType;
    const { unmount } = render(<AuthPage />);

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalledWith(
        expect.stringMatching(/tidak valid atau sudah kedaluwarsa/i),
      );
      expect(screen.getByRole("alert").textContent).toMatch(/tidak valid atau sudah kedaluwarsa/i);
    });

    fireEvent.change(screen.getByLabelText(/Kata sandi/i), { target: { value: "secret123" } });
    fireEvent.click(screen.getByRole("button", { name: /Belum punya akun\? Daftar/i }));

    expect((screen.getByLabelText(/Kata sandi/i) as HTMLInputElement).value).toBe("");
    expect(mockNavigate).toHaveBeenCalledWith({
      to: "/auth",
      search: { mode: "up" },
      replace: true,
    });
    unmount();

    mockNavigate.mockClear();
    mockAuthSearch = {};
    mockAuthState = {
      session: { user: { id: "u1", email: "user@ppbmr.id" } },
      loading: false,
      isAdmin: false,
      isMember: false,
      passwordRecovery: true,
    };

    const { unmount: unmountRecovery } = render(<AuthPage />);
    expect(screen.getByRole("heading", { name: /Atur kata sandi baru/i })).toBeDefined();
    expect(mockNavigate).not.toHaveBeenCalledWith({ to: "/" });
    unmountRecovery();

    mockAuthSearch = { mode: "reset" };
    mockAuthState = {
      session: null,
      loading: false,
      isAdmin: false,
      isMember: false,
      passwordRecovery: false,
    };

    render(<AuthPage />);
    expect(screen.getByRole("alert").textContent).toMatch(/Tautan pemulihan tidak ditemukan/i);
    expect(
      (screen.getByRole("button", { name: /Simpan Kata Sandi Baru/i }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });

  it("allows regular users without a workshop to access /akun and update password", async () => {
    mockAuthState = {
      session: {
        user: {
          id: "u-regular",
          email: "warga@ppbmr.id",
          app_metadata: { provider: "email", providers: ["email"] },
        },
      },
      loading: false,
      isAdmin: false,
      isMember: false,
      passwordRecovery: false,
    };

    const { unmount: unmountHeader } = renderWithQuery(<SiteHeader />);
    fireEvent.click(screen.getByRole("button", { name: /Buka Menu Navigasi/i }));
    const akunLink = await screen.findByRole("link", { name: /Akun & Kata Sandi/i });
    expect(akunLink.getAttribute("href")).toBe("/akun");
    unmountHeader();

    const AkunPage = AkunRoute.options.component as ComponentType;
    const { unmount: unmountAkun } = render(<AkunPage />);
    expect(screen.getByRole("heading", { name: /Akun & Keamanan/i })).toBeDefined();
    expect(screen.getByText("Pengguna")).toBeDefined();

    fireEvent.change(screen.getByLabelText("Kata Sandi Baru"), { target: { value: "baru1234" } });
    fireEvent.change(screen.getByLabelText("Konfirmasi Kata Sandi Baru"), {
      target: { value: "baru1234" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Perbarui Kata Sandi/i }));

    await waitFor(() => {
      expect(mockUpdateUser).toHaveBeenCalledWith({ password: "baru1234" });
      expect(mockToastSuccess).toHaveBeenCalledWith("Kata sandi akun berhasil diperbarui!");
    });
    unmountAkun();

    mockAuthState = {
      session: {
        user: {
          id: "u-google",
          email: "googleuser@ppbmr.id",
          app_metadata: { provider: "google", providers: ["google"] },
        },
      },
      loading: false,
      isAdmin: false,
      isMember: false,
      passwordRecovery: false,
    };

    const { unmount: unmountGoogle } = render(<AkunPage />);
    expect(screen.getByRole("heading", { name: /Buat Kata Sandi Login Email/i })).toBeDefined();
    expect(screen.getByRole("button", { name: /Simpan Kata Sandi/i })).toBeDefined();
    unmountGoogle();

    mockAuthSearch = { section: "account" };
    const Dashboard = DashboardRoute.options.component as ComponentType;
    renderWithQuery(<Dashboard />);
    expect(await screen.findByRole("heading", { name: /Akun & Keamanan/i })).toBeDefined();
  });

  it("shows confirmation screen with 60s resend cooldown after signUp and unconfirmed login resend", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    try {
      mockAuthSearch = { mode: "up" };
      const AuthPage = AuthRoute.options.component as ComponentType;
      const { unmount } = render(<AuthPage />);

      fireEvent.change(screen.getByLabelText(/Nama/i), { target: { value: "Budi Santoso" } });
      fireEvent.change(screen.getByLabelText(/Email/i), { target: { value: "budi@ppbmr.id" } });
      fireEvent.change(screen.getByLabelText(/Kata sandi/i), { target: { value: "secret123" } });
      fireEvent.click(screen.getByRole("button", { name: /^Daftar$/i }));

      await waitFor(() => {
        expect(mockSignUp).toHaveBeenCalledWith(
          expect.objectContaining({
            email: "budi@ppbmr.id",
            options: expect.objectContaining({
              emailRedirectTo: `${window.location.origin}/auth?verified=1`,
            }),
          }),
        );
      });

      expect(await screen.findByRole("heading", { name: /Cek Email Anda/i })).toBeDefined();
      expect(screen.getByText(/budi@ppbmr\.id/i)).toBeDefined();
      expect(screen.getByText(/Spam/i)).toBeDefined();

      const cooldownBtn = screen.getByRole("button", {
        name: /Kirim Ulang Email \(60 dtk\)/i,
      }) as HTMLButtonElement;
      expect(cooldownBtn.disabled).toBe(true);

      await act(async () => {
        vi.advanceTimersByTime(60_000);
      });

      const activeResendBtn = screen.getByRole("button", {
        name: /Kirim Ulang Email Konfirmasi/i,
      }) as HTMLButtonElement;
      expect(activeResendBtn.disabled).toBe(false);

      fireEvent.click(activeResendBtn);
      await waitFor(() => {
        expect(mockResend).toHaveBeenCalledWith({
          type: "signup",
          email: "budi@ppbmr.id",
          options: { emailRedirectTo: `${window.location.origin}/auth?verified=1` },
        });
      });

      fireEvent.click(screen.getByRole("button", { name: /Ganti Email/i }));
      expect(screen.getByRole("heading", { name: /Daftar akun/i })).toBeDefined();
      unmount();

      // Unconfirmed login resend also transitions to the Cek Email Anda status screen
      mockAuthSearch = { mode: "in" };
      mockSignInWithPassword.mockResolvedValueOnce({
        error: { message: "Email not confirmed" },
      });
      render(<AuthPage />);

      fireEvent.change(screen.getByLabelText(/Email/i), { target: { value: "pending@ppbmr.id" } });
      fireEvent.change(screen.getByLabelText(/Kata sandi/i), { target: { value: "secret123" } });
      fireEvent.click(screen.getByRole("button", { name: /^Masuk$/i }));

      const resendFromLogin = await screen.findByRole("button", {
        name: /Kirim Ulang Email Konfirmasi/i,
      });
      fireEvent.click(resendFromLogin);

      expect(await screen.findByRole("heading", { name: /Cek Email Anda/i })).toBeDefined();
      expect(screen.getByText(/pending@ppbmr\.id/i)).toBeDefined();
    } finally {
      vi.useRealTimers();
    }
  });

  it("offers neutral anti-enumeration resend on duplicate signUp and distinguishes verified=1 callback from OAuth", async () => {
    mockAuthSearch = { mode: "up" };
    mockSignUp.mockResolvedValueOnce({
      data: { user: { id: "u-dup", identities: [] }, session: null },
      error: null,
    });

    const AuthPage = AuthRoute.options.component as ComponentType;
    const { unmount } = render(<AuthPage />);

    fireEvent.change(screen.getByLabelText(/Nama/i), { target: { value: "Siti Aminah" } });
    fireEvent.change(screen.getByLabelText(/Email/i), { target: { value: "siti@ppbmr.id" } });
    fireEvent.change(screen.getByLabelText(/Kata sandi/i), { target: { value: "secret123" } });
    fireEvent.click(screen.getByRole("button", { name: /^Daftar$/i }));

    const dupResendBtn = await screen.findByRole("button", {
      name: /Kirim ulang tautan konfirmasi/i,
    });
    fireEvent.click(dupResendBtn);

    await waitFor(() => {
      expect(mockResend).toHaveBeenCalledWith({
        type: "signup",
        email: "siti@ppbmr.id",
        options: { emailRedirectTo: `${window.location.origin}/auth?verified=1` },
      });
    });

    expect(await screen.findByRole("heading", { name: /Cek Email Anda/i })).toBeDefined();
    expect(screen.getByText(/Jika email ini terdaftar dan belum terkonfirmasi/i)).toBeDefined();
    unmount();

    // Arrival with verified=1 and active session shows confirmation toast before redirect
    mockToastSuccess.mockClear();
    mockNavigate.mockClear();
    mockAuthSearch = { verified: true };
    mockAuthState = {
      session: { user: { id: "u-ok", email: "ok@ppbmr.id" } },
      loading: false,
      isAdmin: false,
      isMember: false,
      passwordRecovery: false,
    };

    const { unmount: unmountVerified } = render(<AuthPage />);
    await waitFor(() => {
      expect(mockToastSuccess).toHaveBeenCalledWith("Email berhasil dikonfirmasi! Selamat datang.");
      expect(mockNavigate).toHaveBeenCalledWith({ to: "/" });
    });
    unmountVerified();

    // Arrival without verified flag (e.g. Google OAuth) does NOT show email confirmation toast
    mockToastSuccess.mockClear();
    mockNavigate.mockClear();
    mockAuthSearch = {};
    const { unmount: unmountOAuth } = render(<AuthPage />);
    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith({ to: "/" });
    });
    expect(mockToastSuccess).not.toHaveBeenCalledWith(
      "Email berhasil dikonfirmasi! Selamat datang.",
    );
    unmountOAuth();

    // Arrival with verified=1 AND callback error must NOT show confirmation success toast
    window.history.replaceState(
      {},
      "",
      "/auth?verified=1&error=access_denied&error_description=Email+link+is+invalid+or+has+expired",
    );
    mockToastSuccess.mockClear();
    mockToastError.mockClear();
    mockAuthSearch = { verified: true };
    render(<AuthPage />);
    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalled();
    });
    expect(mockToastSuccess).not.toHaveBeenCalledWith(
      "Email berhasil dikonfirmasi! Selamat datang.",
    );
  });

  it("scopes resend cooldown per email when switching via Ganti Email", async () => {
    mockAuthSearch = { mode: "up" };
    const AuthPage = AuthRoute.options.component as ComponentType;
    render(<AuthPage />);

    fireEvent.change(screen.getByLabelText(/Nama/i), { target: { value: "Budi" } });
    fireEvent.change(screen.getByLabelText(/Email/i), { target: { value: "satu@ppbmr.id" } });
    fireEvent.change(screen.getByLabelText(/Kata sandi/i), { target: { value: "secret123" } });
    fireEvent.click(screen.getByRole("button", { name: /^Daftar$/i }));

    expect(await screen.findByRole("heading", { name: /Cek Email Anda/i })).toBeDefined();
    expect(
      (screen.getByRole("button", { name: /Kirim Ulang Email \(60 dtk\)/i }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: /Ganti Email/i }));
    fireEvent.change(screen.getByLabelText(/Nama/i), { target: { value: "Andi" } });
    fireEvent.change(screen.getByLabelText(/Email/i), { target: { value: "dua@ppbmr.id" } });
    fireEvent.change(screen.getByLabelText(/Kata sandi/i), { target: { value: "secret123" } });
    fireEvent.click(screen.getByRole("button", { name: /^Daftar$/i }));

    expect(await screen.findByRole("heading", { name: /Cek Email Anda/i })).toBeDefined();
    expect(screen.getByText(/dua@ppbmr\.id/i)).toBeDefined();
  });
});
