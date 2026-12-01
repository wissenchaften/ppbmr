import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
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

type AuthMode = "in" | "up" | "forgot" | "reset";

export const Route = createFileRoute("/auth")({
  validateSearch: AuthSearchSchema,
  head: () => ({
    meta: [
      { title: "Masuk — PPBMR" },
      { name: "description", content: "Masuk atau daftar sebagai anggota bengkel PPBMR." },
      { property: "og:title", content: "Masuk — PPBMR" },
      { property: "og:description", content: "Akses akun anggota PPBMR." },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { session } = useAuth();
  const navigate = useNavigate();
  const { mode: searchMode } = Route.useSearch();
  const [mode, setMode] = useState<AuthMode>(searchMode ?? "in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [name, setName] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string | undefined>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (searchMode) {
      setMode(searchMode);
      setFieldErrors({});
    }
  }, [searchMode]);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setMode("reset");
      }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session && mode !== "reset") {
      navigate({ to: "/" });
    }
  }, [session, mode, navigate]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();

    if (mode === "in") {
      const validation = parseWithSchema(LoginSchema, { email, password });
      if (!validation.ok) {
        setFieldErrors(validation.fieldErrors);
        toast.error(validation.message);
        return;
      }
      setFieldErrors({});
      setBusy(true);
      const { error } = await supabase.auth.signInWithPassword(validation.data);
      if (error) toast.error(error.message);
    } else if (mode === "up") {
      const validation = parseWithSchema(RegisterSchema, { name, email, password });
      if (!validation.ok) {
        setFieldErrors(validation.fieldErrors);
        toast.error(validation.message);
        return;
      }
      setFieldErrors({});
      setBusy(true);
      const { error } = await supabase.auth.signUp({
        email: validation.data.email,
        password: validation.data.password,
        options: {
          emailRedirectTo: window.location.origin,
          data: { full_name: validation.data.name },
        },
      });
      if (error) toast.error(error.message);
      else toast.success("Cek email Anda untuk konfirmasi akun.");
    } else if (mode === "forgot") {
      const validation = parseWithSchema(ForgotPasswordSchema, { email });
      if (!validation.ok) {
        setFieldErrors(validation.fieldErrors);
        toast.error(validation.message);
        return;
      }
      setFieldErrors({});
      setBusy(true);
      const { error } = await supabase.auth.resetPasswordForEmail(validation.data.email, {
        redirectTo: `${window.location.origin}/auth?mode=reset`,
      });
      if (error) toast.error(error.message);
      else {
        toast.success("Tautan reset kata sandi telah dikirim ke email Anda.");
        setMode("in");
      }
    } else if (mode === "reset") {
      const validation = parseWithSchema(ResetPasswordSchema, { password, confirmPassword });
      if (!validation.ok) {
        setFieldErrors(validation.fieldErrors);
        toast.error(validation.message);
        return;
      }
      setFieldErrors({});
      setBusy(true);
      const { error } = await supabase.auth.updateUser({ password: validation.data.password });
      if (error) toast.error(error.message);
      else {
        toast.success("Kata sandi berhasil diperbarui!");
        setPassword("");
        setConfirmPassword("");
        navigate({ to: "/" });
      }
    }

    setBusy(false);
  }

  async function google() {
    setBusy(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth`,
      },
    });
    if (error) {
      toast.error(error.message);
      setBusy(false);
    }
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
        : "Pemilik bengkel: daftar dulu, lalu admin akan menghubungkan akun Anda ke bengkel.";

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-2xl border p-8 shadow-card">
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

        <form noValidate onSubmit={submit} className="mt-6 space-y-4">
          {mode === "up" && (
            <div>
              <Label htmlFor="auth-name" className="mb-1.5 block">
                Nama
              </Label>
              <Input
                id="auth-name"
                value={name}
                aria-invalid={Boolean(fieldErrors["name"])}
                onChange={(e) => {
                  setFieldErrors((prev) => ({ ...prev, name: undefined }));
                  setName(e.target.value);
                }}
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
                  setEmail(e.target.value);
                }}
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
                    onClick={() => {
                      setFieldErrors({});
                      setMode("forgot");
                    }}
                    className="text-xs font-semibold text-primary hover:underline"
                  >
                    Lupa kata sandi?
                  </button>
                )}
              </div>
              <Input
                id="auth-password"
                type="password"
                value={password}
                aria-invalid={Boolean(fieldErrors["password"])}
                onChange={(e) => {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                  setPassword(e.target.value);
                }}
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
                value={confirmPassword}
                aria-invalid={Boolean(fieldErrors["confirmPassword"])}
                onChange={(e) => {
                  setFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                  setConfirmPassword(e.target.value);
                }}
              />
              <FieldError message={fieldErrors["confirmPassword"]} />
            </div>
          )}

          <Button className="w-full" disabled={busy}>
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
            className="mt-3 w-full"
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
              className="w-full text-sm text-primary"
              onClick={() => {
                setFieldErrors({});
                setMode(mode === "in" ? "up" : "in");
              }}
            >
              {mode === "in" ? "Belum punya akun? Daftar" : "Sudah punya akun? Masuk"}
            </button>
          )}
          {(mode === "forgot" || mode === "reset") && (
            <button
              type="button"
              className="w-full text-sm text-primary"
              onClick={() => {
                setFieldErrors({});
                setMode("in");
              }}
            >
              Kembali ke halaman Masuk
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
