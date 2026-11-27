import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Building2, CheckCircle2, Clock, FileText, Store, UserX } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { AdminTab } from "@/lib/admin-helpers";
import { Button } from "@/components/ui/button";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminLoadingState,
  AdminPageHeader,
} from "@/components/admin/AdminLayoutPrimitives";
import { ArticleReviewSheet, type AdminArticleItem } from "@/components/admin/ArticleReviewSheet";

export interface AdminStatsSummary {
  pendingArticles: number;
  publishedArticles: number;
  totalWorkshops: number;
  activeWorkshops: number;
  unassignedWorkshops: number;
  pendingApplications: number;
  categories: number;
}

export function AdminOverview({
  stats,
  onNavigate,
}: {
  stats: AdminStatsSummary;
  onNavigate: (tab: AdminTab, sub?: string) => void;
}) {
  const [selectedArticle, setSelectedArticle] = useState<AdminArticleItem | null>(null);

  const {
    data: pendingArticles = [],
    isLoading: loadingArticles,
    isError: errorArticles,
    refetch: refetchArticles,
  } = useQuery<AdminArticleItem[]>({
    queryKey: ["admin-overview-pending-articles"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("articles")
        .select("*,workshops(name,logo_url,slug),article_categories(name)")
        .eq("status", "pending")
        .order("created_at", { ascending: false })
        .limit(5);
      if (error) throw error;
      return data ?? [];
    },
  });

  const {
    data: pendingApps = [],
    isLoading: loadingApps,
    isError: errorApps,
    refetch: refetchApps,
  } = useQuery({
    queryKey: ["admin-overview-pending-apps"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("workshop_applications")
        .select("id,workshop_name,area,created_at")
        .eq("status", "pending")
        .order("created_at", { ascending: false })
        .limit(5);
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: categories = [] } = useQuery({
    queryKey: ["admin-article-categories"],
    queryFn: async () =>
      (
        await supabase
          .from("article_categories")
          .select("id,name")
          .order("sort_order", { ascending: true })
      ).data ?? [],
  });

  const isLoadingQueues = loadingArticles || loadingApps;
  const hasQueueError = errorArticles || errorApps;
  const hasUrgentTasks = pendingArticles.length > 0 || pendingApps.length > 0;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Ringkasan & Tugas"
        description="Klik salah satu kartu ringkasan atau pilih item di antrean prioritas untuk langsung memprosesnya."
      />

      {/* 4 Clickable Action-Oriented KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <button
          type="button"
          onClick={() => onNavigate("articles", "review")}
          className={`group text-left rounded-2xl border p-4 shadow-2xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            stats.pendingArticles > 0
              ? "border-amber-500/30 bg-amber-500/5 hover:bg-amber-500/10"
              : "border-border bg-card hover:bg-muted/40"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-amber-800 dark:text-amber-300">
              Artikel Menunggu Review
            </span>
            <Clock className="h-4 w-4 text-amber-700 dark:text-amber-300" aria-hidden="true" />
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-black text-foreground">
            {stats.pendingArticles}
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
            <span>
              {stats.pendingArticles > 0 ? "Buka antrean review" : "Semua artikel sudah ditinjau"}
            </span>
            <ArrowRight
              className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("workshops", "applications")}
          className={`group text-left rounded-2xl border p-4 shadow-2xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            stats.pendingApplications > 0
              ? "border-signal/30 bg-signal/5 hover:bg-signal/10"
              : "border-border bg-card hover:bg-muted/40"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-signal">Pengajuan Bengkel Baru</span>
            <Store className="h-4 w-4 text-signal" aria-hidden="true" />
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-black text-foreground">
            {stats.pendingApplications}
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
            <span>
              {stats.pendingApplications > 0
                ? "Verifikasi pengajuan masuk"
                : "Belum ada pengajuan baru"}
            </span>
            <ArrowRight
              className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("workshops", "owners")}
          className="group text-left rounded-2xl border border-border bg-card p-4 shadow-2xs transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-primary">Bengkel Tanpa Pemilik</span>
            <UserX className="h-4 w-4 text-primary" aria-hidden="true" />
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-black text-foreground">
            {stats.unassignedWorkshops}
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
            <span>Dari total {stats.totalWorkshops} bengkel</span>
            <ArrowRight
              className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("workshops", "directory")}
          className="group text-left rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-4 shadow-2xs transition-colors hover:bg-emerald-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
              Direktori & Artikel Aktif
            </span>
            <Building2
              className="h-4 w-4 text-emerald-700 dark:text-emerald-300"
              aria-hidden="true"
            />
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-black text-foreground">
            {stats.activeWorkshops}
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
            <span>{stats.publishedArticles} artikel sedang terbit</span>
            <ArrowRight
              className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </div>
        </button>
      </div>

      {/* Urgent Action Inbox */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base sm:text-lg font-black text-foreground">
              Perlu Tindakan Segera
            </h3>
            <p className="text-xs text-muted-foreground">
              Antrean artikel dan pengajuan bengkel terbaru yang menunggu keputusan Anda.
            </p>
          </div>
        </div>

        {isLoadingQueues && <AdminLoadingState label="Memuat antrean prioritas..." />}

        {!isLoadingQueues && hasQueueError && (
          <AdminErrorState
            message="Gagal memuat antrean tugas terbaru."
            onRetry={() => {
              void refetchArticles();
              void refetchApps();
            }}
          />
        )}

        {!isLoadingQueues && !hasQueueError && !hasUrgentTasks && (
          <AdminEmptyState
            icon={<CheckCircle2 className="h-5 w-5 text-emerald-700" aria-hidden="true" />}
            title="Semua antrean moderasi dan pengajuan sudah selesai"
            description="Tidak ada artikel atau pengajuan bengkel baru yang tertunda saat ini."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onNavigate("workshops", "directory")}
                  className="min-h-11 sm:min-h-9 text-xs font-bold"
                >
                  Lihat Daftar Bengkel
                </Button>
                {stats.unassignedWorkshops > 0 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="signal"
                    onClick={() => onNavigate("workshops", "owners")}
                    className="min-h-11 sm:min-h-9 text-xs font-bold"
                  >
                    Tugaskan Pemilik ({stats.unassignedWorkshops})
                  </Button>
                )}
              </div>
            }
          />
        )}

        {!isLoadingQueues && !hasQueueError && hasUrgentTasks && (
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Pending Articles Queue */}
            <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-3 shadow-2xs">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div className="flex items-center gap-2">
                  <FileText
                    className="h-4 w-4 text-amber-700 dark:text-amber-300"
                    aria-hidden="true"
                  />
                  <h4 className="font-extrabold text-sm text-foreground">
                    Artikel Menunggu Review ({stats.pendingArticles})
                  </h4>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => onNavigate("articles", "review")}
                  className="h-8 text-xs font-bold text-primary"
                >
                  Lihat Semua
                </Button>
              </div>

              {pendingArticles.length === 0 ? (
                <p className="py-4 text-xs text-muted-foreground">
                  Tidak ada artikel yang menunggu review.
                </p>
              ) : (
                <div className="divide-y divide-border">
                  {pendingArticles.map((art) => (
                    <div
                      key={art.id}
                      className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="truncate text-sm font-bold text-foreground">{art.title}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {art.workshops?.name ?? "Bengkel"} ·{" "}
                          {new Date(art.created_at).toLocaleDateString("id-ID", {
                            day: "numeric",
                            month: "short",
                          })}
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setSelectedArticle(art)}
                        className="min-h-11 sm:min-h-9 shrink-0 text-xs font-bold"
                      >
                        Tinjau
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Pending Workshop Applications Queue */}
            <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-3 shadow-2xs">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div className="flex items-center gap-2">
                  <Store className="h-4 w-4 text-signal" aria-hidden="true" />
                  <h4 className="font-extrabold text-sm text-foreground">
                    Pengajuan Bengkel Baru ({stats.pendingApplications})
                  </h4>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => onNavigate("workshops", "applications")}
                  className="h-8 text-xs font-bold text-primary"
                >
                  Lihat Semua
                </Button>
              </div>

              {pendingApps.length === 0 ? (
                <p className="py-4 text-xs text-muted-foreground">
                  Tidak ada pengajuan bengkel baru yang menunggu.
                </p>
              ) : (
                <div className="divide-y divide-border">
                  {pendingApps.map((app) => (
                    <div
                      key={app.id}
                      className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="truncate text-sm font-bold text-foreground">
                          {app.workshop_name}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {app.area} ·{" "}
                          {new Date(app.created_at).toLocaleDateString("id-ID", {
                            day: "numeric",
                            month: "short",
                          })}
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => onNavigate("workshops", "applications")}
                        className="min-h-11 sm:min-h-9 shrink-0 text-xs font-bold"
                      >
                        Verifikasi
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      <ArticleReviewSheet
        article={selectedArticle}
        categories={categories}
        open={!!selectedArticle}
        onOpenChange={(open) => {
          if (!open) setSelectedArticle(null);
        }}
        onArticleUpdated={(updated) => setSelectedArticle(updated)}
      />
    </div>
  );
}
