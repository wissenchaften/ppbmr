import { createFileRoute, Link } from "@tanstack/react-router";
import { Building2, KeyRound } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { getAccountRole, getUserAuthProviders } from "@/lib/auth-helpers";
import { Button } from "@/components/ui/button";
import { AccountPasswordSection } from "@/components/dashboard/AccountPasswordSection";

export const Route = createFileRoute("/akun")({
  head: () => ({
    meta: [
      { title: "Akun & Keamanan | PPBMR" },
      { name: "description", content: "Kelola informasi akun dan kata sandi akun PPBMR Anda." },
      { property: "og:title", content: "Akun & Keamanan | PPBMR" },
      { property: "og:description", content: "Pengaturan akun dan kata sandi pengguna PPBMR." },
    ],
  }),
  component: AkunPage,
});

function AkunPage() {
  const { session, loading: authLoading, isAdmin, isMember } = useAuth();

  if (authLoading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        <p className="text-sm text-muted-foreground">Memuat pengaturan akun…</p>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-black text-primary">Akses Terbatas</h1>
        <p className="text-sm text-muted-foreground">
          Silakan masuk terlebih dahulu untuk melihat informasi akun dan mengubah kata sandi.
        </p>
        <Button asChild variant="signal" className="min-h-11 font-bold px-6">
          <Link to="/auth">Masuk Sekarang</Link>
        </Button>
      </div>
    );
  }

  const accountRole = getAccountRole(isAdmin, isMember);
  const authProviders = getUserAuthProviders(session.user);

  return (
    <div className="mx-auto max-w-3xl space-y-5 sm:space-y-6 px-3 py-6 sm:px-4 sm:py-10">
      <header className="flex items-start gap-3">
        <div className="rounded-xl bg-primary/10 p-2.5 text-primary shrink-0">
          <KeyRound className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-black text-foreground">Akun & Keamanan</h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Kelola informasi masuk dan perbarui kata sandi akun PPBMR Anda.
          </p>
        </div>
      </header>

      <AccountPasswordSection
        userEmail={session.user.email ?? ""}
        roleLabel={accountRole.label}
        roleKey={accountRole.key}
        authProviders={authProviders}
      />

      {!isMember && !isAdmin && (
        <section className="rounded-2xl border border-border bg-muted/25 p-4 sm:p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 min-w-0">
            <Building2 className="h-5 w-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-0.5 min-w-0">
              <h2 className="text-sm font-extrabold text-foreground">Pemilik Bengkel Anggota?</h2>
              <p className="text-xs text-muted-foreground">
                Jika Anda ingin mendaftarkan bengkel ke direktori PPBMR, ajukan lewat panel bengkel.
              </p>
            </div>
          </div>
          <Button
            asChild
            variant="outline"
            className="w-full sm:w-auto min-h-11 text-xs font-bold shrink-0"
          >
            <Link to="/dashboard">Buka Panel Bengkel</Link>
          </Button>
        </section>
      )}
    </div>
  );
}
