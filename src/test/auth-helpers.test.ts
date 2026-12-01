import { describe, expect, it } from "vitest";
import {
  extractAuthCallbackError,
  getUserAuthProviders,
  isEmailNotConfirmedError,
  translateAuthError,
} from "@/lib/auth-helpers";

describe("auth-helpers", () => {
  it("translates common Supabase auth errors into Indonesian messages", () => {
    expect(translateAuthError("Invalid login credentials")).toMatch(/Email atau kata sandi salah/i);
    expect(translateAuthError("Email not confirmed")).toMatch(/Email Anda belum dikonfirmasi/i);
    expect(translateAuthError("User already registered")).toMatch(/Email ini sudah terdaftar/i);
    expect(translateAuthError("Email rate limit exceeded")).toMatch(/Terlalu banyak percobaan/i);
    expect(translateAuthError("Auth session missing!")).toMatch(/Sesi pemulihan tidak ditemukan/i);
    expect(translateAuthError("Failed to fetch")).toMatch(/Gagal terhubung ke server autentikasi/i);
    expect(translateAuthError("Pesan khusus lainnya")).toBe("Pesan khusus lainnya");
    expect(translateAuthError("")).toMatch(/Terjadi kesalahan autentikasi/i);
  });

  it("detects email-not-confirmed errors case-insensitively", () => {
    expect(isEmailNotConfirmedError("Email not confirmed")).toBe(true);
    expect(isEmailNotConfirmedError("Invalid login credentials")).toBe(false);
    expect(isEmailNotConfirmedError(undefined)).toBe(false);
  });

  it("extracts and translates Supabase callback errors from query or hash", () => {
    expect(
      extractAuthCallbackError(
        "?error=access_denied&error_description=Email+link+is+invalid+or+has+expired",
        "",
      ),
    ).toMatch(/tidak valid atau sudah kedaluwarsa/i);

    expect(extractAuthCallbackError("", "#error=access_denied&error_code=access_denied")).toMatch(
      /dibatalkan atau ditolak/i,
    );

    expect(extractAuthCallbackError("?mode=in", "")).toBeNull();
  });

  it("identifies email, Google-only, and multi-provider accounts accurately", () => {
    expect(
      getUserAuthProviders({
        app_metadata: { provider: "google", providers: ["google"] },
      }),
    ).toEqual({
      providers: ["google"],
      hasEmailProvider: false,
      isGoogleOnly: true,
    });

    expect(
      getUserAuthProviders({
        app_metadata: { provider: "google", providers: ["google", "email"] },
      }),
    ).toEqual({
      providers: ["google", "email"],
      hasEmailProvider: true,
      isGoogleOnly: false,
    });

    expect(
      getUserAuthProviders({
        identities: [{ provider: "email" }],
      }),
    ).toEqual({
      providers: ["email"],
      hasEmailProvider: true,
      isGoogleOnly: false,
    });

    expect(getUserAuthProviders(null)).toEqual({
      providers: [],
      hasEmailProvider: false,
      isGoogleOnly: false,
    });
  });
});
