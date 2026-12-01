import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, MailCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import {
  extractAuthCallbackError,
  getResendButtonLabel,
  isEmailNotConfirmedError,
  translateAuthError,
} from "@/lib/auth-helpers";
import {
  ForgotPasswordSchema,
  LoginSchema,
  RegisterSchema,
  ResetPasswordSchema,
} from "@/lib/schemas/auth";
import { parseWithSchema } from "@/lib/schemas/common";
import { AuthSearchSchema } from "@/lib/schemas/routes";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const LOGO_PPBMR_URL = "/logo-ppbmr.webp";
const RESEND_COOLDOWN_SECONDS = 60;
const NEUTRAL_RESEND_NOTICE =
  "Jika email ini terdaftar dan belum terkonfirmasi, tautan verifikasi baru telah dikirim. Jika akun sudah aktif, silakan masuk atau gunakan Lupa kata sandi.";

type AuthMode = "in" | "up" | "forgot" | "reset";

interface PendingVerificationState {
  email: string;
  notice: string;
  isNeutral: boolean;
}

function isRateLimitOrNetworkError(message: string | undefined): boolean {
  const lower = (message ?? "").toLowerCase();
  return (
    lower.includes("rate limit") ||
    lower.includes("too many requests") ||
    lower.includes("only request this after") ||
    lower.includes("failed to fetch") ||
    lower.includes("network")
  );
}

export const Route = createFileRoute("/auth")({
  validateSearch: AuthSearchSchema,
  head: () => ({
    meta: [
      { title: "Masuk | PPBMR" },
      { name: "description", content: "Masuk atau daftar akun di portal bengkel PPBMR." },
      { property: "og:title", content: "Masuk | PPBMR" },
      { property: "og:description", content: "Akses akun portal PPBMR." },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const {
    session,
    loading: authLoading = false,
    passwordRecovery = false,
    clearPasswordRecovery,
  } = useAuth();
  const navigate = useNavigate();
  const { mode: searchMode, verified: searchVerified } = Route.useSearch();
  const [mode, setMode] = useState<AuthMode>(passwordRecovery ? "reset" : (searchMode ?? "in"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [name, setName] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string | undefined>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [unconfirmedEmail, setUnconfirmedEmail] = useState<string | null>(null);
  const [duplicateResendEmail, setDuplicateResendEmail] = useState<string | null>(null);
  const [pendingVerification, setPendingVerification] = useState<PendingVerificationState | null>(
    null,
  );
  const [cooldownsByEmail, setCooldownsByEmail] = useState<Record<string, number>>({});
  const [resending, setResending] = useState(false);
  const [busy, setBusy] = useState(false);
  const verifiedToastShownRef = useRef(false);
  const hasCallbackErrorRef = useRef(false);

  const reportAuthError = useCallback((rawMessage?: string): string => {
    const msg = translateAuthError(rawMessage);
    setFormError(msg);
    toast.error(msg);
    return msg;
  }, []);

  const startCooldownForEmail = useCallback((targetEmail: string) => {
    const normalized = targetEmail.trim().toLowerCase();
    setCooldownsByEmail((prev) => ({ ...prev, [normalized]: RESEND_COOLDOWN_SECONDS }));
  }, []);

  const getCooldownForEmail = useCallback(
    (targetEmail: string | null | undefined) => {
      if (!targetEmail) return 0;
      return cooldownsByEmail[targetEmail.trim().toLowerCase()] ?? 0;
    },
    [cooldownsByEmail],
  );

  const switchMode = useCallback(
    (nextMode: AuthMode, opts?: { syncUrl?: boolean }) => {
      setMode(nextMode);
      setPassword("");
      setConfirmPassword("");
      setFieldErrors({});
      setFormError(null);
      setUnconfirmedEmail(null);
      setDuplicateResendEmail(null);
      setPendingVerification(null);
      if (nextMode !== "reset" && passwordRecovery) {
        clearPasswordRecovery?.();
      }
      if (opts?.syncUrl !== false) {
        Promise.resolve(
          navigate({
            to: "/auth",
            search: nextMode === "in" ? {} : { mode: nextMode },
            replace: true,
          }),
        ).catch(() => {});
      }
    },
    [clearPasswordRecovery, navigate, passwordRecovery],
  );

  useEffect(() => {
    const hasActive = Object.values(cooldownsByEmail).some((sec) => sec > 0);
    if (!hasActive) return;

    const timer = setInterval(() => {
      setCooldownsByEmail((prev) => {
        const next: Record<string, number> = {};
        for (const [key, val] of Object.entries(prev)) {
          if (val > 1) next[key] = val - 1;
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownsByEmail]);

  useEffect(() => {
    const callbackError = extractAuthCallbackError(window.location.search, window.location.hash);
    if (!callbackError) return;

    hasCallbackErrorRef.current = true;
    setFormError(callbackError);
    toast.error(callbackError);

    const url = new URL(window.location.href);
    for (const key of ["error", "error_code", "error_description"]) {
      url.searchParams.delete(key);
    }
    url.hash = "";
    window.history.replaceState({}, "", url.pathname + url.search);
  }, []);

  useEffect(() => {
    if (passwordRecovery) {
      setMode("reset");
      setPendingVerification(null);
      setFieldErrors({});
      return;
    }
    if (searchMode) {
      setMode(searchMode);
      setPendingVerification(null);
      setFieldErrors({});
    }
  }, [passwordRecovery, searchMode]);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setMode("reset");
        setPendingVerification(null);
        setFormError(null);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session && !passwordRecovery && mode !== "reset") {
      if (searchVerified && !hasCallbackErrorRef.current && !verifiedToastShownRef.current) {
        verifiedToastShownRef.current = true;
        toast.success("Email berhasil dikonfirmasi! Selamat datang.");
      }
      navigate({ to: "/" });
    }
  }, [session, passwordRecovery, mode, searchVerified, navigate]);

  async function sendVerificationEmail(
    targetEmail: string,
    notice: string,
    successToast: string,
    isNeutral = false,
  ) {
    setResending(true);
    setFormError(null);
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: targetEmail,
        options: {
          emailRedirectTo: `${window.location.origin}/auth?verified=1`,
        },
      });
      if (error && (!isNeutral || isRateLimitOrNetworkError(error.message))) {
        reportAuthError(error.message);
        return;
      }

      setUnconfirmedEmail(null);
      setDuplicateResendEmail(null);
      setPendingVerification({ email: targetEmail, notice, isNeutral });
      startCooldownForEmail(targetEmail);
      toast.success(successToast);
    } catch (err) {
      reportAuthError(err instanceof Error ? err.message : undefined);
    } finally {
      setResending(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setUnconfirmedEmail(null);
    setDuplicateResendEmail(null);

    if (mode === "in") {
      const validation = parseWithSchema(LoginSchema, { email, password });
      if (!validation.ok) {
        setFieldErrors(validation.fieldErrors);
        toast.error(validation.message);
        return;
      }
      setFieldErrors({});
      setBusy(true);
      try {
        const { error } = await supabase.auth.signInWithPassword(validation.data);
        if (error) {
          reportAuthError(error.message);
          if (isEmailNotConfirmedError(error.message)) {
            setUnconfirmedEmail(validation.data.email);
          }
        }
      } catch (err) {
        reportAuthError(err instanceof Error ? err.message : undefined);
      } finally {
        setBusy(false);
      }
    } else if (mode === "up") {
      const validation = parseWithSchema(RegisterSchema, { name, email, password });
      if (!validation.ok) {
        setFieldErrors(validation.fieldErrors);
        toast.error(validation.message);
        return;
      }
      setFieldErrors({});
      setBusy(true);
      try {
        const { data, error } = await supabase.auth.signUp({
          email: validation.data.email,
          password: validation.data.password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth?verified=1`,
            data: { full_name: validation.data.name },
          },
        });
        if (error) {
          reportAuthError(error.message);
        } else if (
          data?.user &&
          Array.isArray(data.user.identities) &&
          data.user.identities.length === 0
        ) {
          // Supabase returns an empty identities array instead of an error for existing accounts.
          const msg = reportAuthError("User already registered");
          setFieldErrors({ email: msg });
          setDuplicateResendEmail(validation.data.email);
        } else if (data?.session) {
          toast.success("Akun berhasil dibuat dan Anda sudah masuk.");
          setPassword("");
          setConfirmPassword("");
        } else {
          toast.success("Cek email Anda untuk tautan konfirmasi akun.");
          setPassword("");
          setConfirmPassword("");
          setPendingVerification({
            email: validation.data.email,
            notice:
              "Kami telah mengirim tautan konfirmasi ke email Anda. Buka tautan tersebut untuk mengaktifkan akun dan masuk ke portal.",
            isNeutral: false,
          });
          startCooldownForEmail(validation.data.email);
        }
      } catch (err) {
        reportAuthError(err instanceof Error ? err.message : undefined);
      } finally {
        setBusy(false);
      }
    } else if (mode === "forgot") {
      const validation = parseWithSchema(ForgotPasswordSchema, { email });
      if (!validation.ok) {
        setFieldErrors(validation.fieldErrors);
        toast.error(validation.message);
        return;
      }
      setFieldErrors({});
      setBusy(true);
      try {
        const { error } = await supabase.auth.resetPasswordForEmail(validation.data.email, {
          redirectTo: `${window.location.origin}/auth?mode=reset`,
        });
        if (error) {
          reportAuthError(error.message);
        } else {
          toast.success("Tautan reset kata sandi telah dikirim ke email Anda.");
          switchMode("in");
        }
      } catch (err) {
        reportAuthError(err instanceof Error ? err.message : undefined);
      } finally {
        setBusy(false);
      }
    } else if (mode === "reset") {
      if (!authLoading && !session) {
        reportAuthError("Auth session missing");
        return;
      }
      const validation = parseWithSchema(ResetPasswordSchema, { password, confirmPassword });
      if (!validation.ok) {
        setFieldErrors(validation.fieldErrors);
        toast.error(validation.message);
        return;
      }
      setFieldErrors({});
      setBusy(true);
      try {
        const { error } = await supabase.auth.updateUser({ password: validation.data.password });
        if (error) {
          reportAuthError(error.message);
        } else {
          clearPasswordRecovery?.();
          toast.success("Kata sandi berhasil diperbarui!");
          setPassword("");
          setConfirmPassword("");
          navigate({ to: "/" });
        }
      } catch (err) {
        reportAuthError(err instanceof Error ? err.message : undefined);
      } finally {
        setBusy(false);
      }
    }
  }

  async function google() {
    setFormError(null);
    setUnconfirmedEmail(null);
    setDuplicateResendEmail(null);
    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth`,
        },
      });
      if (error) {
        reportAuthError(error.message);
        setBusy(false);
      }
    } catch (err) {
      reportAuthError(err instanceof Error ? err.message : undefined);
      setBusy(false);
    }
  }

  if (pendingVerification) {
    const pendingCooldown = getCooldownForEmail(pendingVerification.email);
    return (
      <div className="mx-auto max-w-md px-4 py-10 sm:py-14">
        <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-card space-y-5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <MailCheck className="h-7 w-7" aria-hidden="true" />
          </div>
          <div className="space-y-2 text-center">
            <h1 className="text-2xl font-black text-primary">Cek Email Anda</h1>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {pendingVerification.notice}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-muted/40 p-3.5 text-center space-y-1">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Email Tujuan
            </div>
            <div className="text-sm font-bold text-foreground break-all">
              {pendingVerification.email}
            </div>
          </div>

          <div className="rounded-xl border border-border bg-muted/25 p-3.5 text-xs text-muted-foreground leading-relaxed">
            Belum menerima pesan? Periksa folder <strong className="text-foreground">Spam</strong>,{" "}
            <strong className="text-foreground">Junk</strong>, atau tab{" "}
            <strong className="text-foreground">Promosi</strong> di kotak masuk Anda.
          </div>

          {formError && (
            <div
              role="alert"
              className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive flex items-start gap-2 font-medium"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          <div className="space-y-2.5">
            <Button
              type="button"
              variant="outline"
              disabled={resending || pendingCooldown > 0}
              onClick={() =>
                void sendVerificationEmail(
                  pendingVerification.email,
                  pendingVerification.notice,
                  pendingVerification.isNeutral
                    ? "Permintaan tautan konfirmasi telah diproses."
                    : "Email konfirmasi baru telah dikirim.",
                  pendingVerification.isNeutral,
                )
              }
              className="w-full min-h-11 font-bold"
            >
              {getResendButtonLabel(resending, pendingCooldown)}
            </Button>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => switchMode("up")}
                className="w-full min-h-11 text-xs font-semibold"
              >
                Ganti Email
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => switchMode("in")}
                className="w-full min-h-11 text-xs font-semibold text-primary"
              >
                Kembali ke halaman Masuk
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const heading =
    mode === "in"
      ? "Masuk"
      : mode === "up"
        ? "Daftar akun"
        : mode === "forgot"
          ? "Lupa kata sandi"
          : "Atur kata sandi baru";

  const subtitle =
    mode === "forgot"
      ? "Masukkan email akun Anda untuk menerima tautan pemulihan kata sandi."
      : mode === "reset"
        ? "Masukkan kata sandi baru minimal 6 karakter untuk akun Anda."
        : "Masuk atau daftar untuk mengelola akun Anda. Pemilik bengkel dapat menghubungkan akun ke bengkel melalui admin.";

  const missingRecoverySession = mode === "reset" && !authLoading && !session;
  const unconfirmedCooldown = getCooldownForEmail(unconfirmedEmail);
  const duplicateCooldown = getCooldownForEmail(duplicateResendEmail);

  return (
    <div className="mx-auto max-w-md px-4 py-10 sm:py-14">
      <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-card">
        <img
          src={LOGO_PPBMR_URL}
          alt="Logo PPBMR"
          width={128}
          height={67}
          className="mx-auto h-16 w-auto object-contain"
          loading="eager"
        />
        <h1 className="mt-4 text-center text-2xl font-black text-primary">{heading}</h1>
        <p className="mt-1 text-center text-sm text-muted-foreground">{subtitle}</p>

        {formError && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive space-y-2"
          >
            <div className="flex items-start gap-2 font-medium">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{formError}</span>
            </div>
            {unconfirmedEmail && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={resending || unconfirmedCooldown > 0}
                onClick={() =>
                  void sendVerificationEmail(
                    unconfirmedEmail,
                    "Kami telah mengirim ulang tautan konfirmasi ke email Anda. Buka tautan tersebut untuk mengaktifkan akun dan masuk.",
                    "Email konfirmasi baru telah dikirim. Periksa kotak masuk atau spam Anda.",
                  )
                }
                className="w-full min-h-11 gap-1.5 text-xs font-bold border-destructive/30 text-foreground"
              >
                <MailCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {getResendButtonLabel(resending, unconfirmedCooldown)}
              </Button>
            )}
            {duplicateResendEmail && (
              <div className="flex flex-col gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={resending || duplicateCooldown > 0}
                  onClick={() =>
                    void sendVerificationEmail(
                      duplicateResendEmail,
                      NEUTRAL_RESEND_NOTICE,
                      "Permintaan tautan konfirmasi telah diproses.",
                      true,
                    )
                  }
                  className="w-full min-h-11 gap-1.5 text-xs font-bold border-destructive/30 text-foreground"
                >
                  <MailCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  {getResendButtonLabel(
                    resending,
                    duplicateCooldown,
                    "Kirim ulang tautan konfirmasi",
                  )}
                </Button>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => switchMode("in")}
                    className="font-semibold text-primary hover:underline min-h-9"
                  >
                    Masuk ke akun
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode("forgot")}
                    className="font-semibold text-primary hover:underline min-h-9"
                  >
                    Lupa kata sandi?
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {missingRecoverySession && !formError && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200 space-y-2"
          >
            <div className="flex items-start gap-2 font-medium">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Tautan pemulihan tidak ditemukan atau sudah kedaluwarsa. Minta tautan baru untuk
                mengatur ulang kata sandi.
              </span>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => switchMode("forgot")}
              className="w-full min-h-11 text-xs font-bold"
            >
              Minta Tautan Reset Baru
            </Button>
          </div>
        )}

        <form noValidate onSubmit={submit} className="mt-6 space-y-4">
          {mode === "up" && (
            <div>
              <Label htmlFor="auth-name" className="mb-1.5 block">
                Nama
              </Label>
              <Input
                id="auth-name"
                autoComplete="name"
                value={name}
                aria-invalid={Boolean(fieldErrors["name"])}
                onChange={(e) => {
                  setFieldErrors((prev) => ({ ...prev, name: undefined }));
                  setName(e.target.value);
                }}
                className="min-h-11"
              />
              <FieldError message={fieldErrors["name"]} />
            </div>
          )}

          {(mode === "in" || mode === "up" || mode === "forgot") && (
            <div>
              <Label htmlFor="auth-email" className="mb-1.5 block">
                Email
              </Label>
              <Input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                aria-invalid={Boolean(fieldErrors["email"])}
                onChange={(e) => {
                  setFieldErrors((prev) => ({ ...prev, email: undefined }));
                  setFormError(null);
                  setUnconfirmedEmail(null);
                  setDuplicateResendEmail(null);
                  setEmail(e.target.value);
                }}
                className="min-h-11"
              />
              <FieldError message={fieldErrors["email"]} />
            </div>
          )}

          {(mode === "in" || mode === "up" || mode === "reset") && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <Label htmlFor="auth-password">
                  {mode === "reset" ? "Kata sandi baru" : "Kata sandi"}
                </Label>
                {mode === "in" && (
                  <button
                    type="button"
                    onClick={() => switchMode("forgot")}
                    className="min-h-11 sm:min-h-0 inline-flex items-center text-xs font-semibold text-primary hover:underline"
                  >
                    Lupa kata sandi?
                  </button>
                )}
              </div>
              <Input
                id="auth-password"
                type="password"
                autoComplete={mode === "in" ? "current-password" : "new-password"}
                value={password}
                aria-invalid={Boolean(fieldErrors["password"])}
                onChange={(e) => {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                  setFormError(null);
                  setPassword(e.target.value);
                }}
                className="min-h-11"
              />
              <FieldError message={fieldErrors["password"]} />
            </div>
          )}

          {mode === "reset" && (
            <div>
              <Label htmlFor="auth-confirm-password" className="mb-1.5 block">
                Konfirmasi kata sandi baru
              </Label>
              <Input
                id="auth-confirm-password"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                aria-invalid={Boolean(fieldErrors["confirmPassword"])}
                onChange={(e) => {
                  setFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                  setConfirmPassword(e.target.value);
                }}
                className="min-h-11"
              />
              <FieldError message={fieldErrors["confirmPassword"]} />
            </div>
          )}

          <Button
            type="submit"
            className="w-full min-h-11 font-bold"
            disabled={busy || missingRecoverySession}
          >
            {mode === "in"
              ? "Masuk"
              : mode === "up"
                ? "Daftar"
                : mode === "forgot"
                  ? "Kirim Tautan Reset"
                  : "Simpan Kata Sandi Baru"}
          </Button>
        </form>

        {(mode === "in" || mode === "up") && (
          <Button
            type="button"
            variant="outline"
            className="mt-3 w-full min-h-11 font-semibold"
            onClick={google}
            disabled={busy}
          >
            Lanjut dengan Google
          </Button>
        )}

        <div className="mt-4 space-y-2 text-center">
          {(mode === "in" || mode === "up") && (
            <button
              type="button"
              className="w-full min-h-11 text-sm font-medium text-primary hover:underline"
              onClick={() => switchMode(mode === "in" ? "up" : "in")}
            >
              {mode === "in" ? "Belum punya akun? Daftar" : "Sudah punya akun? Masuk"}
            </button>
          )}
          {(mode === "forgot" || mode === "reset") && (
            <button
              type="button"
              className="w-full min-h-11 text-sm font-medium text-primary hover:underline"
              onClick={() => switchMode("in")}
            >
              Kembali ke halaman Masuk
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
