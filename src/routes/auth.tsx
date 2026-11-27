import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const LOGO_PPBMR_URL = "/logo-ppbmr.png";

type AuthMode = "in" | "up" | "forgot" | "reset";

interface AuthSearchParams {
  mode?: AuthMode | undefined;
}

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>): AuthSearchParams => {
    const raw = search["mode"];
    if (raw === "up" || raw === "forgot" || raw === "reset" || raw === "in") {
      return { mode: raw };
    }
    return {};
  },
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
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (searchMode) {
      setMode(searchMode);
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
    setBusy(true);

    if (mode === "in") {
      const id = email.trim().toLowerCase();
      const loginEmail = id.includes("@")
        ? id
        : id === "pbmr malang raya"
          ? "admin@ppbmr-malangraya.id"
          : id;
      const { error } = await supabase.auth.signInWithPassword({ email: loginEmail, password });
      if (error) toast.error(error.message);
    } else if (mode === "up") {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: window.location.origin, data: { full_name: name } },
      });
      if (error) toast.error(error.message);
      else toast.success("Cek email Anda untuk konfirmasi akun.");
    } else if (mode === "forgot") {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/auth?mode=reset`,
      });
      if (error) toast.error(error.message);
      else {
        toast.success("Tautan reset kata sandi telah dikirim ke email Anda.");
        setMode("in");
      }
    } else if (mode === "reset") {
      if (password !== confirmPassword) {
        toast.error("Konfirmasi kata sandi tidak cocok.");
        setBusy(false);
        return;
      }
      const { error } = await supabase.auth.updateUser({ password });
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
    const r = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
    });
    if (r.error) toast.error(String(r.error.message ?? r.error));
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

        <form onSubmit={submit} className="mt-6 space-y-4">
          {mode === "up" && (
            <div>
              <Label>Nama</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
          )}

          {(mode === "in" || mode === "up" || mode === "forgot") && (
            <div>
              <Label>{mode === "in" ? "Email atau username" : "Email"}</Label>
              <Input
                type={mode === "in" ? "text" : "email"}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          )}

          {(mode === "in" || mode === "up" || mode === "reset") && (
            <div>
              <div className="flex items-center justify-between">
                <Label>{mode === "reset" ? "Kata sandi baru" : "Kata sandi"}</Label>
                {mode === "in" && (
                  <button
                    type="button"
                    onClick={() => setMode("forgot")}
                    className="text-xs font-semibold text-primary hover:underline"
                  >
                    Lupa kata sandi?
                  </button>
                )}
              </div>
              <Input
                type="password"
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
          )}

          {mode === "reset" && (
            <div>
              <Label>Konfirmasi kata sandi baru</Label>
              <Input
                type="password"
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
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
          <Button variant="outline" className="mt-3 w-full" onClick={google}>
            Lanjut dengan Google
          </Button>
        )}

        <div className="mt-4 space-y-2 text-center">
          {(mode === "in" || mode === "up") && (
            <button
              type="button"
              className="w-full text-sm text-primary"
              onClick={() => setMode(mode === "in" ? "up" : "in")}
            >
              {mode === "in" ? "Belum punya akun? Daftar" : "Sudah punya akun? Masuk"}
            </button>
          )}
          {(mode === "forgot" || mode === "reset") && (
            <button
              type="button"
              className="w-full text-sm text-primary"
              onClick={() => setMode("in")}
            >
              Kembali ke halaman Masuk
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
