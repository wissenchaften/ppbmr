import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  CheckCircle2,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  FolderPlus,
  Plus,
  Search,
  Trash2,
  Undo2,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import {
  ADMIN_PAGE_SIZE,
  ARTICLE_STATUS_CONFIG,
  paginateItems,
  slugifyText,
  type AdminArticlesSub,
} from "@/lib/admin-helpers";
import { deleteArticleCover } from "@/lib/storage";
import { ArticleCategorySchema, ArticleModerationSchema } from "@/lib/schemas/article";
import { parseWithSchema } from "@/lib/schemas/common";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { WorkshopLogo } from "@/components/WorkshopLogo";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminLoadingState,
  AdminPageHeader,
  AdminPagination,
  AdminSubNav,
} from "@/components/admin/AdminLayoutPrimitives";
import { ArticleReviewSheet, type AdminArticleItem } from "@/components/admin/ArticleReviewSheet";

export function ArticleManagement({
  activeSub,
  onSubChange,
  pendingCount,
}: {
  activeSub: AdminArticlesSub;
  onSubChange: (sub: AdminArticlesSub) => void;
  pendingCount: number;
}) {
  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Artikel & Konten"
        description="Tinjau artikel masuk dari bengkel, kelola seluruh arsip publikasi, serta atur kategori artikel."
      />

      <AdminSubNav
        ariaLabel="Sub menu artikel dan konten"
        activeId={activeSub}
        onChange={onSubChange}
        items={[
          { id: "review", label: "Menunggu Review", badge: pendingCount },
          { id: "all", label: "Semua Artikel" },
          { id: "categories", label: "Kategori" },
        ]}
      />

      {activeSub === "categories" ? <CategoryManager /> : <ArticleTableList mode={activeSub} />}
    </div>
  );
}

function ArticleTableList({ mode }: { mode: "review" | "all" }) {
  const qc = useQueryClient();
  const isReviewMode = mode === "review";

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "draft" | "pending" | "published" | "rejected"
  >("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [visibilityFilter, setVisibilityFilter] = useState<"all" | "public" | "members">("all");
  const [currentPage, setCurrentPage] = useState(1);

  const [reviewArticle, setReviewArticle] = useState<AdminArticleItem | null>(null);
  const [articleToUnpublish, setArticleToUnpublish] = useState<AdminArticleItem | null>(null);
  const [isUnpublishing, setIsUnpublishing] = useState(false);
  const [articleToDelete, setArticleToDelete] = useState<AdminArticleItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const { data: categories = [] } = useQuery({
    queryKey: ["admin-article-categories"],
    queryFn: async () =>
      (
        await supabase
          .from("article_categories")
          .select("*")
          .order("sort_order", { ascending: true })
      ).data ?? [],
  });

  const {
    data: articles = [],
    isLoading,
    isError,
    refetch,
  } = useQuery<AdminArticleItem[]>({
    queryKey: ["admin-articles", isReviewMode ? "pending" : undefined],
    queryFn: async () => {
      let q = supabase
        .from("articles")
        .select("*,workshops(name,logo_url,slug),article_categories(name)")
        .order("created_at", { ascending: false });
      if (isReviewMode) {
        q = q.eq("status", "pending");
      }
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
  });

  useEffect(() => {
    setCurrentPage(1);
  }, [mode, searchQuery, statusFilter, categoryFilter, visibilityFilter]);

  const counts = useMemo(
    () => ({
      all: articles.length,
      draft: articles.filter((a) => a.status === "draft").length,
      pending: articles.filter((a) => a.status === "pending").length,
      published: articles.filter((a) => a.status === "published").length,
      rejected: articles.filter((a) => a.status === "rejected").length,
    }),
    [articles],
  );

  const filteredArticles = useMemo(() => {
    return articles.filter((a) => {
      if (!isReviewMode && statusFilter !== "all" && a.status !== statusFilter) return false;
      if (!isReviewMode && categoryFilter !== "all" && a.category_id !== categoryFilter) {
        return false;
      }
      if (!isReviewMode && visibilityFilter !== "all" && a.visibility !== visibilityFilter) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const titleMatch = a.title.toLowerCase().includes(q);
        const workshopMatch = (a.workshops?.name ?? "").toLowerCase().includes(q);
        if (!titleMatch && !workshopMatch) return false;
      }
      return true;
    });
  }, [articles, isReviewMode, statusFilter, categoryFilter, visibilityFilter, searchQuery]);

  const paginated = useMemo(
    () => paginateItems(filteredArticles, currentPage, ADMIN_PAGE_SIZE),
    [filteredArticles, currentPage],
  );

  const hasActiveFilter =
    Boolean(searchQuery.trim()) ||
    (!isReviewMode &&
      (statusFilter !== "all" || categoryFilter !== "all" || visibilityFilter !== "all"));

  function resetFilters() {
    setSearchQuery("");
    setStatusFilter("all");
    setCategoryFilter("all");
    setVisibilityFilter("all");
  }

  async function confirmUnpublish() {
    if (!articleToUnpublish) return;
    const validation = parseWithSchema(ArticleModerationSchema, {
      status: "pending",
      admin_note: articleToUnpublish.admin_note ?? "",
    });
    if (!validation.ok) {
      toast.error(validation.message);
      return;
    }

    setIsUnpublishing(true);
    const { error } = await supabase
      .from("articles")
      .update(validation.data)
      .eq("id", articleToUnpublish.id);
    setIsUnpublishing(false);

    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success(`Publikasi "${articleToUnpublish.title}" ditarik kembali ke antrean review.`);
    setArticleToUnpublish(null);
    qc.invalidateQueries({ queryKey: ["admin-articles"] });
    qc.invalidateQueries({ queryKey: ["admin-kpi-stats"] });
    qc.invalidateQueries({ queryKey: ["admin-pending-count"] });
    qc.invalidateQueries({ queryKey: ["admin-overview-pending-articles"] });
  }

  async function confirmDelete() {
    if (!articleToDelete) return;
    setIsDeleting(true);
    if (articleToDelete.cover_url) {
      await deleteArticleCover(articleToDelete.cover_url);
    }
    const { error } = await supabase.from("articles").delete().eq("id", articleToDelete.id);
    setIsDeleting(false);

    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success(`Artikel "${articleToDelete.title}" berhasil dihapus permanen.`);
    setArticleToDelete(null);
    qc.invalidateQueries({ queryKey: ["admin-articles"] });
    qc.invalidateQueries({ queryKey: ["admin-kpi-stats"] });
    qc.invalidateQueries({ queryKey: ["admin-pending-count"] });
    qc.invalidateQueries({ queryKey: ["admin-overview-pending-articles"] });
  }

  return (
    <div className="space-y-4">
      {/* Search & Filters */}
      <div className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-2xs">
        <div className={isReviewMode ? "grid gap-3" : "grid gap-3 sm:grid-cols-[1fr_200px_180px]"}>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              aria-label="Cari artikel"
              placeholder="Cari judul artikel atau nama bengkel..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 text-sm h-11 sm:h-10"
            />
          </div>

          {!isReviewMode && (
            <>
              <select
                aria-label="Filter kategori artikel"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="flex h-11 sm:h-10 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="all">Semua Kategori</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter visibilitas artikel"
                value={visibilityFilter}
                onChange={(e) =>
                  setVisibilityFilter(e.target.value as "all" | "public" | "members")
                }
                className="flex h-11 sm:h-10 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="all">Semua Visibilitas</option>
                <option value="public">Publik (Semua)</option>
                <option value="members">Khusus Anggota</option>
              </select>
            </>
          )}
        </div>

        {!isReviewMode && (
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "all", label: "Semua", count: counts.all },
                { id: "pending", label: "Menunggu Review", count: counts.pending },
                { id: "published", label: "Terbit", count: counts.published },
                { id: "rejected", label: "Ditolak", count: counts.rejected },
                { id: "draft", label: "Draf", count: counts.draft },
              ] as const
            ).map((item) => {
              const active = statusFilter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setStatusFilter(item.id)}
                  className={`inline-flex min-h-11 sm:min-h-8 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    active
                      ? "bg-primary text-primary-foreground shadow-2xs"
                      : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <span>{item.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                      active
                        ? "bg-primary-foreground/20 text-primary-foreground"
                        : "bg-background text-foreground"
                    }`}
                  >
                    {item.count}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {isLoading && <AdminLoadingState label="Memuat data artikel..." />}

      {!isLoading && isError && (
        <AdminErrorState
          message="Gagal mengambil daftar artikel dari server."
          onRetry={() => void refetch()}
        />
      )}

      {!isLoading && !isError && filteredArticles.length === 0 && (
        <AdminEmptyState
          icon={
            isReviewMode && !hasActiveFilter ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-700" aria-hidden="true" />
            ) : (
              <FileText className="h-5 w-5" aria-hidden="true" />
            )
          }
          title={
            hasActiveFilter
              ? "Tidak ada artikel yang cocok dengan filter"
              : isReviewMode
                ? "Semua artikel telah selesai ditinjau"
                : "Belum ada artikel di sistem"
          }
          description={
            hasActiveFilter
              ? "Coba ubah kata kunci pencarian atau reset filter untuk melihat semua artikel."
              : isReviewMode
                ? "Artikel baru yang dikirim oleh bengkel akan muncul di sini."
                : "Artikel yang ditulis pemilik bengkel akan tampil di tabel ini."
          }
          action={
            hasActiveFilter ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={resetFilters}
                className="min-h-11 sm:min-h-9 text-xs font-bold"
              >
                Reset Filter
              </Button>
            ) : undefined
          }
        />
      )}

      {!isLoading && !isError && paginated.items.length > 0 && (
        <>
          {/* Desktop Structured Table */}
          <div className="hidden md:block rounded-2xl border border-border bg-card shadow-2xs overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className="w-[44%] font-bold text-xs text-foreground">
                    Artikel
                  </TableHead>
                  <TableHead className="font-bold text-xs text-foreground">
                    Bengkel & Kategori
                  </TableHead>
                  <TableHead className="font-bold text-xs text-foreground">
                    {isReviewMode ? "Diajukan" : "Status"}
                  </TableHead>
                  <TableHead className="text-right font-bold text-xs text-foreground">
                    Aksi
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginated.items.map((a) => {
                  const statusCfg =
                    ARTICLE_STATUS_CONFIG[a.status] ?? ARTICLE_STATUS_CONFIG["pending"];
                  return (
                    <TableRow key={a.id}>
                      <TableCell className="align-top py-3.5">
                        <div className="flex items-start gap-3">
                          {a.cover_url && (
                            <img
                              src={a.cover_url}
                              alt=""
                              width={64}
                              height={44}
                              className="h-11 w-16 shrink-0 rounded-lg border border-border object-cover bg-muted"
                            />
                          )}
                          <div className="min-w-0 space-y-1">
                            <p className="font-bold text-sm text-foreground line-clamp-1">
                              {a.title}
                            </p>
                            <p className="text-xs text-muted-foreground line-clamp-1">
                              {a.content}
                            </p>
                            {a.admin_note && (
                              <p className="text-[11px] text-amber-800 dark:text-amber-300 line-clamp-1">
                                Catatan: {a.admin_note}
                              </p>
                            )}
                          </div>
                        </div>
                      </TableCell>

                      <TableCell className="align-top py-3.5">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <WorkshopLogo
                              name={a.workshops?.name ?? "Bengkel"}
                              url={a.workshops?.logo_url ?? null}
                              className="h-6 w-6 rounded-md text-[10px]"
                            />
                            <span className="text-xs font-semibold text-foreground">
                              {a.workshops?.name ?? "Bengkel"}
                            </span>
                          </div>
                          {a.article_categories?.name && (
                            <span className="inline-block rounded-md bg-secondary px-2 py-0.5 text-[11px] font-semibold text-secondary-foreground">
                              {a.article_categories.name}
                            </span>
                          )}
                        </div>
                      </TableCell>

                      <TableCell className="align-top py-3.5">
                        {isReviewMode ? (
                          <span className="text-xs text-muted-foreground">
                            {new Date(a.created_at).toLocaleDateString("id-ID", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })}
                          </span>
                        ) : (
                          <div className="space-y-1">
                            <span
                              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusCfg?.className}`}
                            >
                              {statusCfg?.label}
                            </span>
                            {a.status === "published" && (
                              <p className="text-[11px] text-muted-foreground">
                                {a.visibility === "public" ? "Untuk Publik" : "Khusus Anggota"}
                              </p>
                            )}
                          </div>
                        )}
                      </TableCell>

                      <TableCell className="align-top py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant={isReviewMode ? "signal" : "outline"}
                            onClick={() => setReviewArticle(a)}
                            className="h-9 gap-1.5 text-xs font-bold"
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            {isReviewMode ? "Tinjau Artikel" : "Tinjau & Edit"}
                          </Button>

                          {!isReviewMode && a.status === "published" && (
                            <>
                              <Button
                                asChild
                                size="sm"
                                variant="ghost"
                                className="h-9 w-9 p-0"
                                title="Buka artikel di halaman publik"
                              >
                                <Link
                                  to="/artikel/$id"
                                  params={{ id: a.id }}
                                  aria-label={`Buka artikel ${a.title}`}
                                >
                                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                                </Link>
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => setArticleToUnpublish(a)}
                                className="h-9 w-9 p-0 text-amber-800 hover:bg-amber-500/10 hover:text-amber-900"
                                aria-label={`Tarik publikasi ${a.title}`}
                                title="Tarik publikasi"
                              >
                                <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </Button>
                            </>
                          )}

                          {!isReviewMode && (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => setArticleToDelete(a)}
                              className="h-9 w-9 p-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
                              aria-label={`Hapus artikel ${a.title}`}
                              title="Hapus permanen"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          {/* Mobile Compact Cards */}
          <div className="grid gap-3 md:hidden">
            {paginated.items.map((a) => {
              const statusCfg = ARTICLE_STATUS_CONFIG[a.status] ?? ARTICLE_STATUS_CONFIG["pending"];
              return (
                <div
                  key={a.id}
                  className="rounded-2xl border border-border bg-card p-4 shadow-2xs space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-foreground leading-snug">{a.title}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {a.workshops?.name ?? "Bengkel"} ·{" "}
                        {new Date(a.created_at).toLocaleDateString("id-ID", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusCfg?.className}`}
                    >
                      {statusCfg?.label}
                    </span>
                  </div>

                  <p className="text-xs text-muted-foreground line-clamp-2">{a.content}</p>

                  <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-border">
                    <Button
                      type="button"
                      size="sm"
                      variant={isReviewMode ? "signal" : "outline"}
                      onClick={() => setReviewArticle(a)}
                      className="min-h-11 flex-1 gap-1.5 text-xs font-bold"
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      {isReviewMode ? "Tinjau Artikel" : "Tinjau & Edit"}
                    </Button>
                    {!isReviewMode && a.status === "published" && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setArticleToUnpublish(a)}
                        className="min-h-11 px-3 text-xs font-bold text-amber-800"
                      >
                        <Undo2 className="h-3.5 w-3.5 mr-1" aria-hidden="true" /> Tarik
                      </Button>
                    )}
                    {!isReviewMode && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setArticleToDelete(a)}
                        aria-label={`Hapus artikel ${a.title}`}
                        className="min-h-11 min-w-11 p-0 text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <AdminPagination
            safePage={paginated.safePage}
            totalPages={paginated.totalPages}
            startIndex={paginated.startIndex}
            endIndex={paginated.endIndex}
            totalItems={paginated.totalItems}
            itemLabel="artikel"
            onPageChange={setCurrentPage}
          />
        </>
      )}

      {/* Right Slide-Over Review Panel */}
      <ArticleReviewSheet
        article={reviewArticle}
        categories={categories}
        open={!!reviewArticle}
        onOpenChange={(open) => {
          if (!open) setReviewArticle(null);
        }}
        onArticleUpdated={(updated) => setReviewArticle(updated)}
      />

      {/* Unpublish Confirmation */}
      <AlertDialog
        open={!!articleToUnpublish}
        onOpenChange={(open) => !open && setArticleToUnpublish(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Tarik Publikasi Artikel?</AlertDialogTitle>
            <AlertDialogDescription>
              Artikel &quot;{articleToUnpublish?.title}&quot; akan disembunyikan dari pembaca dan
              dikembalikan ke antrean Menunggu Review.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isUnpublishing}>Batal</AlertDialogCancel>
            <AlertDialogAction
              disabled={isUnpublishing}
              onClick={(e) => {
                e.preventDefault();
                void confirmUnpublish();
              }}
              className="font-bold"
            >
              {isUnpublishing ? "Memproses..." : "Ya, Tarik Publikasi"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Confirmation */}
      <AlertDialog
        open={!!articleToDelete}
        onOpenChange={(open) => !open && setArticleToDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Artikel Permanen?</AlertDialogTitle>
            <AlertDialogDescription>
              Artikel &quot;{articleToDelete?.title}&quot; milik bengkel &quot;
              {articleToDelete?.workshops?.name ?? "Bengkel"}&quot; akan dihapus permanen beserta
              foto sampulnya.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              disabled={isDeleting}
              onClick={(e) => {
                e.preventDefault();
                void confirmDelete();
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90 font-bold"
            >
              {isDeleting ? "Menghapus..." : "Ya, Hapus Permanen"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function CategoryManager() {
  const qc = useQueryClient();
  const {
    data: categories = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["admin-article-categories"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("article_categories")
        .select("*")
        .order("sort_order", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: articleCategoryLinks = [] } = useQuery({
    queryKey: ["admin-article-category-counts"],
    queryFn: async () => (await supabase.from("articles").select("category_id")).data ?? [],
  });

  const articleCountsByCategory = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of articleCategoryLinks) {
      if (row.category_id) {
        counts.set(row.category_id, (counts.get(row.category_id) ?? 0) + 1);
      }
    }
    return counts;
  }, [articleCategoryLinks]);

  const [name, setName] = useState("");
  const [addError, setAddError] = useState<string | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingCategory, setEditingCategory] = useState<{
    id: string;
    name: string;
    slug: string;
    sort_order: string;
  } | null>(null);
  const [editErrors, setEditErrors] = useState<Record<string, string | undefined>>({});
  const [isUpdating, setIsUpdating] = useState(false);
  const [categoryToDelete, setCategoryToDelete] = useState<{
    id: string;
    name: string;
    articleCount: number;
  } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const maxOrder = categories.reduce((max, c) => Math.max(max, c.sort_order), 0);
    const validation = parseWithSchema(ArticleCategorySchema, {
      name,
      slug: slugifyText(name),
      sort_order: maxOrder + 1,
    });
    if (!validation.ok) {
      setAddError(validation.message);
      toast.error(validation.message);
      return;
    }

    setAddError(undefined);
    setIsSubmitting(true);
    const { error } = await supabase.from("article_categories").insert(validation.data);
    setIsSubmitting(false);

    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success(`Kategori "${validation.data.name}" berhasil ditambahkan.`);
    setName("");
    qc.invalidateQueries({ queryKey: ["admin-article-categories"] });
    qc.invalidateQueries({ queryKey: ["article-categories"] });
    qc.invalidateQueries({ queryKey: ["admin-kpi-stats"] });
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingCategory) return;
    const validation = parseWithSchema(ArticleCategorySchema, {
      name: editingCategory.name,
      slug: editingCategory.slug.trim()
        ? editingCategory.slug.trim()
        : slugifyText(editingCategory.name),
      sort_order: editingCategory.sort_order,
    });
    if (!validation.ok) {
      setEditErrors(validation.fieldErrors);
      toast.error(validation.message);
      return;
    }

    setEditErrors({});
    setIsUpdating(true);
    const { error } = await supabase
      .from("article_categories")
      .update(validation.data)
      .eq("id", editingCategory.id);
    setIsUpdating(false);

    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success(`Kategori "${validation.data.name}" berhasil diperbarui.`);
    setEditingCategory(null);
    qc.invalidateQueries({ queryKey: ["admin-article-categories"] });
    qc.invalidateQueries({ queryKey: ["article-categories"] });
  }

  async function confirmDeleteCategory() {
    if (!categoryToDelete) return;
    setIsDeleting(true);
    const { error } = await supabase
      .from("article_categories")
      .delete()
      .eq("id", categoryToDelete.id);
    setIsDeleting(false);

    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success(`Kategori "${categoryToDelete.name}" berhasil dihapus.`);
    setCategoryToDelete(null);
    qc.invalidateQueries({ queryKey: ["admin-article-categories"] });
    qc.invalidateQueries({ queryKey: ["article-categories"] });
    qc.invalidateQueries({ queryKey: ["admin-kpi-stats"] });
  }

  const previewSlug = slugifyText(name);

  return (
    <div className="space-y-6">
      <form
        noValidate
        onSubmit={handleAdd}
        className="rounded-2xl border border-border bg-card p-5 shadow-2xs space-y-3"
      >
        <div className="flex items-center gap-2">
          <FolderPlus className="h-4 w-4 text-primary" aria-hidden="true" />
          <h3 className="font-black text-base sm:text-lg text-foreground">Tambah Kategori Baru</h3>
        </div>
        <p className="text-xs text-muted-foreground">
          Kategori dipakai oleh pemilik bengkel untuk mengelompokkan artikel edukasi otomotif.
        </p>

        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <div className="flex-1 space-y-1">
            <Label htmlFor="new-category-name" className="sr-only">
              Nama kategori baru
            </Label>
            <Input
              id="new-category-name"
              placeholder="Contoh: Perawatan Berkala, Sistem Pendingin..."
              value={name}
              aria-invalid={Boolean(addError)}
              onChange={(e) => {
                setAddError(undefined);
                setName(e.target.value);
              }}
              className="h-11 sm:h-10 text-sm"
            />
            <FieldError message={addError} />
          </div>
          <Button
            type="submit"
            variant="signal"
            disabled={isSubmitting || !name.trim()}
            className="min-h-11 sm:min-h-10 font-bold shrink-0"
          >
            <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
            {isSubmitting ? "Menyimpan..." : "Tambah Kategori"}
          </Button>
        </div>

        {name.trim() && (
          <p className="text-xs text-muted-foreground">
            Pratinjau slug URL:{" "}
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-primary font-bold">
              /{previewSlug || "slug-otomatis"}
            </code>
          </p>
        )}
      </form>

      {isLoading && <AdminLoadingState label="Memuat daftar kategori..." />}

      {!isLoading && isError && (
        <AdminErrorState
          message="Gagal memuat daftar kategori artikel."
          onRetry={() => void refetch()}
        />
      )}

      {!isLoading && !isError && categories.length === 0 && (
        <AdminEmptyState
          icon={<FolderPlus className="h-5 w-5" aria-hidden="true" />}
          title="Belum ada kategori artikel"
          description="Tambahkan kategori pertama menggunakan formulir di atas agar pemilik bengkel dapat memilih topik artikel."
        />
      )}

      {!isLoading && !isError && categories.length > 0 && (
        <div className="rounded-2xl border border-border bg-card p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div>
              <h3 className="font-black text-base text-foreground">Daftar Kategori Aktif</h3>
              <p className="text-xs text-muted-foreground">
                Total {categories.length} kategori tersedia di formulir penulisan artikel.
              </p>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {categories.map((c) => {
              const articleCount = articleCountsByCategory.get(c.id) ?? 0;
              return (
                <div
                  key={c.id}
                  className="flex items-center justify-between rounded-xl border border-border bg-muted/20 p-3.5"
                >
                  <div className="space-y-1 min-w-0">
                    <span className="inline-block rounded-md bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary border border-primary/20">
                      {c.name}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground font-mono">
                      <span>/{c.slug}</span>
                      <span aria-hidden="true">·</span>
                      <span>Urutan #{c.sort_order}</span>
                      <span aria-hidden="true">·</span>
                      <span>{articleCount} artikel</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="min-h-11 min-w-11 sm:min-h-8 sm:min-w-8 p-0 text-muted-foreground hover:bg-primary/10 hover:text-primary"
                      aria-label={`Edit kategori ${c.name}`}
                      onClick={() => {
                        setEditErrors({});
                        setEditingCategory({
                          id: c.id,
                          name: c.name,
                          slug: c.slug,
                          sort_order: String(c.sort_order),
                        });
                      }}
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="min-h-11 min-w-11 sm:min-h-8 sm:min-w-8 p-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      aria-label={`Hapus kategori ${c.name}`}
                      onClick={() => setCategoryToDelete({ id: c.id, name: c.name, articleCount })}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <Dialog open={!!editingCategory} onOpenChange={(open) => !open && setEditingCategory(null)}>
        <DialogContent className="max-w-md p-6">
          <DialogHeader>
            <DialogTitle className="text-lg font-black">Edit Kategori Artikel</DialogTitle>
          </DialogHeader>
          {editingCategory && (
            <form noValidate onSubmit={handleSaveEdit} className="space-y-4 pt-2">
              <div className="space-y-1.5">
                <Label htmlFor="edit-cat-name" className="text-xs font-bold">
                  Nama Kategori
                </Label>
                <Input
                  id="edit-cat-name"
                  value={editingCategory.name}
                  aria-invalid={Boolean(editErrors["name"])}
                  onChange={(e) => {
                    setEditErrors((prev) => ({ ...prev, name: undefined }));
                    setEditingCategory((prev) => (prev ? { ...prev, name: e.target.value } : null));
                  }}
                />
                <FieldError message={editErrors["name"]} className="mt-0" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-cat-slug" className="text-xs font-bold">
                  Slug URL
                </Label>
                <Input
                  id="edit-cat-slug"
                  value={editingCategory.slug}
                  aria-invalid={Boolean(editErrors["slug"])}
                  onChange={(e) => {
                    setEditErrors((prev) => ({ ...prev, slug: undefined }));
                    setEditingCategory((prev) => (prev ? { ...prev, slug: e.target.value } : null));
                  }}
                  className="font-mono text-xs"
                />
                <FieldError message={editErrors["slug"]} className="mt-0" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-cat-order" className="text-xs font-bold">
                  Urutan Tampil
                </Label>
                <Input
                  id="edit-cat-order"
                  type="number"
                  value={editingCategory.sort_order}
                  aria-invalid={Boolean(editErrors["sort_order"])}
                  onChange={(e) => {
                    setEditErrors((prev) => ({ ...prev, sort_order: undefined }));
                    setEditingCategory((prev) =>
                      prev ? { ...prev, sort_order: e.target.value } : null,
                    );
                  }}
                />
                <FieldError message={editErrors["sort_order"]} className="mt-0" />
              </div>
              <div className="flex justify-end gap-2 border-t border-border pt-3">
                <Button type="button" variant="outline" onClick={() => setEditingCategory(null)}>
                  Batal
                </Button>
                <Button type="submit" disabled={isUpdating} className="font-bold">
                  {isUpdating ? "Menyimpan..." : "Simpan Perubahan"}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={!!categoryToDelete}
        onOpenChange={(open) => !open && setCategoryToDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Kategori Artikel?</AlertDialogTitle>
            <AlertDialogDescription>
              Kategori &quot;{categoryToDelete?.name}&quot; akan dihapus.{" "}
              {categoryToDelete && categoryToDelete.articleCount > 0
                ? `Saat ini ada ${categoryToDelete.articleCount} artikel yang memakai kategori ini dan kategorinya akan menjadi kosong.`
                : "Saat ini belum ada artikel yang memakai kategori ini."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              disabled={isDeleting}
              onClick={(e) => {
                e.preventDefault();
                void confirmDeleteCategory();
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90 font-bold"
            >
              {isDeleting ? "Menghapus..." : "Ya, Hapus Kategori"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
