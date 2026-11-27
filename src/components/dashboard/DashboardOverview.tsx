import { Link } from "@tanstack/react-router";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  Megaphone,
  PenSquare,
  Store,
  Tag,
} from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";
import { Button } from "@/components/ui/button";
import type { CompletionItem, DashboardSection } from "./constants";

interface DashboardOverviewProps {
  workshop: Tables<"workshops">;
  completion: {
    percentage: number;
    completed: number;
    total: number;
    items: CompletionItem[];
    missing: CompletionItem[];
  };
  articles: Tables<"articles">[];
  articlesLoading: boolean;
  onNavigateSection: (section: DashboardSection) => void;
  onEditRejectedArticle: (article: Tables<"articles">) => void;
  onWriteNewArticle: () => void;
}

export function DashboardOverview({
  workshop,
  completion,
  articles,
  articlesLoading,
  onNavigateSection,
  onEditRejectedArticle,
  onWriteNewArticle,
}: DashboardOverviewProps) {
  const rejectedArticles = articles.filter((a) => a.status === "rejected");
  const pendingCount = articles.filter((a) => a.status === "pending").length;
  const publishedCount = articles.filter((a) => a.status === "published").length;
  const draftCount = articles.filter((a) => a.status === "draft").length;
  const hasPromo = Boolean(workshop.promo_title?.trim());

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Peringatan Tindak Lanjut Nyata: Artikel Ditolak / Perlu Revisi */}
      {rejectedArticles.length > 0 && (
        <section
          aria-label="Artikel perlu revisi"
          className="rounded-2xl border border-destructive/40 bg-destructive/5 p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="h-5 w-5 shrink-0 text-destructive mt-0.5" />
            <div className="space-y-1 flex-1 min-w-0">
              <h2 className="text-base font-extrabold text-foreground">
                {rejectedArticles.length} Artikel Perlu Diperbaiki
              </h2>
              <p className="text-xs text-muted-foreground">
                Admin meminta penyesuaian sebelum artikel berikut dapat diterbitkan.
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {rejectedArticles.map((art) => (
              <div
                key={art.id}
                className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <p className="text-sm font-bold text-foreground line-clamp-2 break-words">
                    {art.title}
                  </p>
                  {art.admin_note && (
                    <p className="text-xs text-muted-foreground break-words">
                      <span className="font-semibold text-foreground">Catatan Admin:</span>{" "}
                      {art.admin_note}
                    </p>
                  )}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onEditRejectedArticle(art)}
                  className="w-full sm:w-auto shrink-0 min-h-11 sm:min-h-9 font-bold text-xs"
                >
                  Perbaiki Artikel
                </Button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Status Kelengkapan Profil */}
      <section className="rounded-2xl border border-border bg-card p-4 sm:p-6 space-y-4 sm:space-y-5">
        <div className="space-y-1.5">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-base sm:text-lg font-extrabold text-foreground leading-snug">
              Kelengkapan Profil Bengkel
            </h2>
            <span
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs sm:text-sm font-black ${
                completion.percentage === 100
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
                  : "border-primary/30 bg-primary/10 text-primary"
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              {completion.percentage}%
            </span>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {completion.percentage === 100
              ? "Seluruh informasi utama bengkel Anda sudah lengkap dan siap dilihat pelanggan."
              : `${completion.completed} dari ${completion.total} informasi utama terisi. Lengkapi item di bawah agar profil lebih meyakinkan.`}
          </p>
        </div>

        <div
          className="h-2.5 w-full overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-valuenow={completion.percentage}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Persentase kelengkapan profil bengkel"
        >
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              completion.percentage === 100 ? "bg-emerald-600" : "bg-primary"
            }`}
            style={{ width: `${completion.percentage}%` }}
          />
        </div>

        {completion.missing.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-bold text-foreground">
              Belum dilengkapi (klik untuk langsung mengisi):
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {completion.missing.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => onNavigateSection(item.section)}
                  className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-border bg-muted/30 px-3.5 py-2 text-left text-xs font-semibold text-foreground transition-colors hover:border-primary/50 hover:bg-primary/5"
                >
                  <span className="min-w-0 break-words">{item.label}</span>
                  <ChevronRight className="h-4 w-4 text-primary shrink-0" />
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Ringkasan Operasional: Promo & Artikel */}
      <div className="grid gap-4 md:grid-cols-2">
        <section className="flex flex-col justify-between rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-4">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-signal/10 text-signal">
                  <Megaphone className="h-4 w-4" />
                </div>
                <h2 className="text-base font-extrabold text-foreground">Promo Bengkel</h2>
              </div>
              <span
                className={`shrink-0 rounded-lg border px-2.5 py-1 text-xs font-bold ${
                  hasPromo
                    ? "border-signal/30 bg-signal/10 text-signal"
                    : "border-border bg-muted text-muted-foreground"
                }`}
              >
                {hasPromo ? "Aktif" : "Nonaktif"}
              </span>
            </div>
            {hasPromo ? (
              <p className="text-sm font-semibold text-foreground line-clamp-2 break-words">
                {workshop.promo_title}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground leading-relaxed">
                Belum ada promo aktif. Anda dapat memasang penawaran servis di halaman profil publik
                kapan saja.
              </p>
            )}
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={() => onNavigateSection("promo")}
            className="w-full min-h-11 justify-between gap-2 font-bold text-xs px-3.5"
          >
            <span className="flex items-center gap-2 min-w-0 truncate">
              <Tag className="h-4 w-4 shrink-0 text-signal" />
              <span className="truncate">
                {hasPromo ? "Kelola Promo Aktif" : "Pasang Promo Bengkel"}
              </span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0" />
          </Button>
        </section>

        <section className="flex flex-col justify-between rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <BookOpen className="h-4 w-4" />
                </div>
                <h2 className="text-base font-extrabold text-foreground">Artikel Bengkel</h2>
              </div>
              {!articlesLoading && (
                <span className="shrink-0 text-xs font-semibold text-muted-foreground">
                  Total {articles.length}
                </span>
              )}
            </div>

            {articlesLoading ? (
              <p className="text-xs text-muted-foreground">Memuat status artikel…</p>
            ) : (
              <div className="grid grid-cols-3 gap-1.5 sm:gap-2 text-center">
                <div className="rounded-xl border border-border bg-muted/30 p-2 sm:p-2.5">
                  <div className="text-lg font-black text-foreground">{publishedCount}</div>
                  <div className="text-[11px] font-medium text-muted-foreground">Terbit</div>
                </div>
                <div className="rounded-xl border border-border bg-muted/30 p-2 sm:p-2.5">
                  <div className="text-lg font-black text-foreground">{pendingCount}</div>
                  <div className="text-[11px] font-medium text-muted-foreground">Ditinjau</div>
                </div>
                <div className="rounded-xl border border-border bg-muted/30 p-2 sm:p-2.5">
                  <div className="text-lg font-black text-foreground">{draftCount}</div>
                  <div className="text-[11px] font-medium text-muted-foreground">Draf</div>
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 min-[340px]:grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onNavigateSection("articles")}
              className="min-h-11 font-bold text-xs px-2.5 sm:px-4"
            >
              Daftar Artikel
            </Button>
            <Button
              type="button"
              variant="signal"
              onClick={onWriteNewArticle}
              className="min-h-11 font-bold text-xs gap-1.5 px-2.5 sm:px-4"
            >
              <PenSquare className="h-3.5 w-3.5 shrink-0" />
              Tulis Baru
            </Button>
          </div>
        </section>
      </div>

      {/* Akses Cepat */}
      <section className="rounded-2xl border border-border bg-muted/25 p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start sm:items-center gap-2.5">
            <Store className="h-4 w-4 text-primary shrink-0 mt-0.5 sm:mt-0" />
            <p className="text-xs font-medium text-foreground leading-relaxed">
              Periksa bagaimana pelanggan melihat bengkel Anda di direktori publik PPBMR.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => onNavigateSection("identity")}
              className="w-full sm:w-auto min-h-11 sm:min-h-9 text-xs font-bold"
            >
              Ubah Identitas & Peta
            </Button>
            <Button
              asChild
              variant="outline"
              className="w-full sm:w-auto min-h-11 sm:min-h-9 text-xs font-bold"
            >
              <Link to="/bengkel/$slug" params={{ slug: workshop.slug }}>
                Buka Halaman Publik <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
