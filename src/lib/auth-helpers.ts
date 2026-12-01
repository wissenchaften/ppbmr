export function isEmailNotConfirmedError(message: string | undefined | null): boolean {
  return Boolean(message && message.toLowerCase().includes("email not confirmed"));
}

export function translateAuthError(
  message: string | undefined | null,
  fallback = "Terjadi kesalahan autentikasi. Silakan coba lagi.",
): string {
  const raw = message?.trim() ?? "";
  if (!raw) return fallback;

  const lower = raw.toLowerCase();

  if (lower.includes("invalid login credentials") || lower.includes("invalid_credentials")) {
    return "Email atau kata sandi salah. Periksa kembali atau gunakan Lupa kata sandi.";
  }
  if (lower.includes("email not confirmed")) {
    return "Email Anda belum dikonfirmasi. Cek kotak masuk atau kirim ulang tautan konfirmasi.";
  }
  if (lower.includes("user already registered") || lower.includes("already been registered")) {
    return "Email ini sudah terdaftar. Silakan masuk atau gunakan Lupa kata sandi.";
  }
  if (
    lower.includes("email rate limit exceeded") ||
    lower.includes("over_email_send_rate_limit") ||
    lower.includes("too many requests") ||
    lower.includes("for security purposes, you can only request this after")
  ) {
    return "Terlalu banyak percobaan dalam waktu singkat. Coba lagi beberapa saat.";
  }
  if (lower.includes("password should be at least")) {
    return "Kata sandi minimal 6 karakter.";
  }
  if (lower.includes("new password should be different from the old password")) {
    return "Kata sandi baru harus berbeda dari kata sandi sebelumnya.";
  }
  if (lower.includes("auth session missing")) {
    return "Sesi pemulihan tidak ditemukan atau sudah kedaluwarsa. Silakan minta tautan reset baru.";
  }
  if (
    lower.includes("otp_expired") ||
    lower.includes("email link is invalid or has expired") ||
    lower.includes("token has expired or is invalid")
  ) {
    return "Tautan verifikasi atau pemulihan tidak valid atau sudah kedaluwarsa.";
  }
  if (lower.includes("access_denied")) {
    return "Akses masuk dibatalkan atau ditolak.";
  }
  if (lower.includes("failed to fetch") || lower.includes("networkerror")) {
    return "Gagal terhubung ke server autentikasi. Periksa koneksi internet Anda.";
  }
  if (lower.includes("database error querying schema") || lower.includes("database error")) {
    return "Terjadi gangguan akun pada server. Silakan hubungi pengurus PPBMR.";
  }

  return raw;
}

export function extractAuthCallbackError(search: string, hash: string): string | null {
  const searchParams = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const hashParams = new URLSearchParams(hash.startsWith("#") ? hash.slice(1) : hash);

  const rawDescription =
    searchParams.get("error_description") ??
    hashParams.get("error_description") ??
    searchParams.get("error_code") ??
    hashParams.get("error_code") ??
    searchParams.get("error") ??
    hashParams.get("error");

  if (!rawDescription || !rawDescription.trim()) return null;
  return translateAuthError(rawDescription);
}

export interface AuthProviderInfo {
  providers: string[];
  hasEmailProvider: boolean;
  isGoogleOnly: boolean;
}

export function getUserAuthProviders(
  user:
    | {
        app_metadata?: Record<string, unknown> | null;
        identities?: Array<{ provider?: string }> | null;
      }
    | null
    | undefined,
): AuthProviderInfo {
  const set = new Set<string>();
  const appMeta = user?.app_metadata;

  if (appMeta && Array.isArray(appMeta["providers"])) {
    for (const item of appMeta["providers"]) {
      if (typeof item === "string" && item.trim()) set.add(item.trim().toLowerCase());
    }
  }
  if (appMeta && typeof appMeta["provider"] === "string" && appMeta["provider"].trim()) {
    set.add(appMeta["provider"].trim().toLowerCase());
  }
  if (Array.isArray(user?.identities)) {
    for (const identity of user.identities) {
      if (typeof identity?.provider === "string" && identity.provider.trim()) {
        set.add(identity.provider.trim().toLowerCase());
      }
    }
  }

  const providers = Array.from(set);
  const hasEmailProvider = providers.includes("email");
  const isGoogleOnly = providers.includes("google") && !hasEmailProvider;
  return { providers, hasEmailProvider, isGoogleOnly };
}

export type AccountRoleKey = "admin" | "member" | "user";

export function getAccountRole(
  isAdmin: boolean,
  isMemberOrOwner: boolean,
): { key: AccountRoleKey; label: string } {
  if (isAdmin) return { key: "admin", label: "Admin PPBMR" };
  if (isMemberOrOwner) return { key: "member", label: "Pemilik Bengkel" };
  return { key: "user", label: "Pengguna" };
}

export function getResendButtonLabel(
  resending: boolean,
  cooldownSeconds: number,
  idleLabel = "Kirim Ulang Email Konfirmasi",
): string {
  if (resending) return "Mengirim Ulang…";
  if (cooldownSeconds > 0) return `Kirim Ulang Email (${cooldownSeconds} dtk)`;
  return idleLabel;
}
