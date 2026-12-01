import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, ArrowLeft, BookOpen, Edit3, Info, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { stripMarkdownExcerpt } from "@/lib/index-helpers";
import { ArticleAuthorSubmitSchema } from "@/lib/schemas/article";
import { clearFieldErrorKey, getFieldError, parseWithSchema } from "@/lib/schemas/common";
import { deleteArticleCover } from "@/lib/storage";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ImageUploader } from "@/components/ImageUploader";
import { MarkdownEditor } from "@/components/MarkdownEditor";
import { TagInput } from "@/components/TagInput";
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
import { ARTICLE_STATUS, DEFAULT_ARTICLE_STATUS } from "./constants";

export type ArticleItem = Tables<"articles"> & {
  article_categories?: { name: string } | null;
};

interface ArticleSectionProps {
  workshop: Tables<"workshops">;
  uid: string;
  sub: "list" | "write";
  onSubChange: (sub: "list" | "write") => void;
  externalEditArticle: Tables<"articles"> | null;
  onClearExternalEdit: () => void;
  onDirtyChange?: (dirty: boolean) => void;
}

export function ArticleSection({
  workshop,
  uid,
  sub,
  onSubChange,
  externalEditArticle,
  onClearExternalEdit,
  onDirtyChange,
}: ArticleSectionProps) {
  const qc = useQueryClient();

  const { data: categories = [] } = useQuery({
    queryKey: ["article-categories"],
    queryFn: async () =>
      (
        await supabase
          .from("article_categories")
          .select("*")
          .order("sort_order", { ascending: true })
      ).data ?? [],
  });

  const {
    data: list = [],
    isLoading,
    isError,
    refetch,
  } = useQuery<ArticleItem[]>({
    queryKey: ["my-articles", workshop.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("articles")
        .select("*,article_categories(name)")
        .eq("workshop_id", workshop.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const [filterStatus, setFilterStatus] = useState<
    "all" | "draft" | "pending" | "published" | "rejected"
  >("all");
  const [editingArticle, setEditingArticle] = useState<Tables<"articles"> | null>(null);
  const [articleToDelete, setArticleToDelete] = useState<Tables<"articles"> | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [discardDialogOpen, setDiscardDialogOpen] = useState(false);

  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [content, setContent] = useState("");
  const [cover, setCover] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string | undefined>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isEditorDirty =
    sub === "write" &&
    (editingArticle
      ? title.trim() !== editingArticle.title.trim() ||
        categoryId !== (editingArticle.category_id ?? "") ||
        content !== editingArticle.content ||
        cover !== (editingArticle.cover_url ?? "") ||
        tags.join("|") !== (editingArticle.tags ?? []).join("|")
      : Boolean(title.trim() || categoryId || tags.length > 0 || content.trim() || cover));

  useEffect(() => {
    onDirtyChange?.(isEditorDirty);
  }, [isEditorDirty, onDirtyChange]);

  useEffect(() => {
    if (externalEditArticle) {
      setEditingArticle(externalEditArticle);
      setTitle(externalEditArticle.title);
      setCategoryId(externalEditArticle.category_id ?? "");
      setTags(externalEditArticle.tags ?? []);
      setContent(externalEditArticle.content);
      setCover(externalEditArticle.cover_url ?? "");
      onClearExternalEdit();
    }
  }, [externalEditArticle, onClearExternalEdit]);

  function startEdit(a: Tables<"articles">) {
    setEditingArticle(a);
    setTitle(a.title);
    setCategoryId(a.category_id ?? "");
    setTags(a.tags ?? []);
    setContent(a.content);
    setCover(a.cover_url ?? "");
    setFieldErrors({});
    onSubChange("write");
  }

  function resetEditorAndReturn() {
    setEditingArticle(null);
    setTitle("");
    setCategoryId("");
    setTags([]);
    setContent("");
    setCover("");
    setFieldErrors({});
    onSubChange("list");
  }

  function requestCancelEdit() {
    if (isEditorDirty) {
      setDiscardDialogOpen(true);
      return;
    }
    resetEditorAndReturn();
  }

  function startNewArticle() {
    setEditingArticle(null);
    setTitle("");
    setCategoryId("");
    setTags([]);
    setContent("");
    setCover("");
    setFieldErrors({});
    onSubChange("write");
  }

  async function submitArticle(targetStatus: "draft" | "pending") {
    const validation = parseWithSchema(ArticleAuthorSubmitSchema, {
      title,
      category_id: categoryId,
      content,
      tags,
      cover_url: cover,
      status: targetStatus,
    });
    if (!validation.ok) {
      setFieldErrors(validation.fieldErrors);
      toast.error(validation.message);
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);
    if (editingArticle) {
      const { error } = await supabase
        .from("articles")
        .update(validation.data)
        .eq("id", editingArticle.id);

      setIsSubmitting(false);
      if (error) {
        toast.error(error.message);
        return;
      }

      toast.success(
        targetStatus === "draft"
          ? "Draf artikel diperbarui."
          : "Artikel diperbarui dan diajukan ke admin!",
      );
    } else {
      const { error } = await supabase.from("articles").insert({
        workshop_id: workshop.id,
        author_id: uid,
        ...validation.data,
      });

      setIsSubmitting(false);
      if (error) {
        toast.error(error.message);
        return;
      }

      toast.success(
        targetStatus === "draft"
          ? "Draf artikel tersimpan."
          : "Artikel dikirim dan menunggu peninjauan admin.",
      );
    }

    resetEditorAndReturn();
    qc.invalidateQueries({ queryKey: ["my-articles", workshop.id] });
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

    toast.success("Artikel berhasil dihapus.");
    setArticleToDelete(null);
    qc.invalidateQueries({ queryKey: ["my-articles", workshop.id] });
  }

  const counts = {
    all: list.length,
    draft: list.filter((a) => a.status === "draft").length,
    pending: list.filter((a) => a.status === "pending").length,
    published: list.filter((a) => a.status === "published").length,
    rejected: list.filter((a) => a.status === "rejected").length,
  };

  const filteredList =
    filterStatus === "all" ? list : list.filter((a) => a.status === filterStatus);

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant={sub === "list" ? "default" : "outline"}
            onClick={() => {
              if (sub === "write") {
                requestCancelEdit();
              } else {
                onSubChange("list");
              }
            }}
            className="flex-1 sm:flex-initial min-h-11 rounded-xl font-bold text-xs px-3 sm:px-4"
          >
            Artikel Saya ({list.length})
          </Button>
          <Button
            type="button"
            variant={sub === "write" && !editingArticle ? "signal" : "outline"}
            onClick={startNewArticle}
            className="flex-1 sm:flex-initial min-h-11 rounded-xl font-bold text-xs gap-1.5 px-3 sm:px-4"
          >
            <Plus className="h-4 w-4 shrink-0" /> Tulis Artikel Baru
          </Button>
        </div>

        {sub === "write" && (
          <Button
            type="button"
            variant="ghost"
            onClick={requestCancelEdit}
            className="min-h-11 text-xs text-muted-foreground hover:text-foreground self-start"
          >
            <ArrowLeft className="mr-1.5 h-3.5 w-3.5" /> Kembali ke Daftar
          </Button>
        )}
      </div>

      {sub === "list" && (
        <div className="space-y-4">
          {list.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pb-1">
              {(
                [
                  { id: "all", label: "Semua", count: counts.all },
                  { id: "draft", label: "Draf", count: counts.draft },
                  { id: "pending", label: "Menunggu Review", count: counts.pending },
                  { id: "published", label: "Terbit", count: counts.published },
                  { id: "rejected", label: "Perlu Revisi", count: counts.rejected },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilterStatus(item.id)}
                  className={`inline-flex min-h-11 sm:min-h-10 items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors ${
                    filterStatus === item.id
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <span>{item.label}</span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                      filterStatus === item.id
                        ? "bg-primary-foreground/20 text-primary-foreground"
                        : "bg-background text-foreground"
                    }`}
                  >
                    {item.count}
                  </span>
                </button>
              ))}
            </div>
          )}

          {isLoading && (
            <div className="rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
              Memuat daftar artikel bengkel Anda…
            </div>
          )}

          {isError && (
            <div className="rounded-2xl border border-destructive/40 bg-destructive/5 p-6 text-center space-y-3">
              <p className="text-sm font-semibold text-foreground">
                Gagal memuat daftar artikel. Periksa koneksi Anda lalu coba lagi.
              </p>
              <Button
                type="button"
                variant="outline"
                onClick={() => void refetch()}
                className="min-h-11 font-bold"
              >
                Muat Ulang Artikel
              </Button>
            </div>
          )}

          {!isLoading && !isError && list.length === 0 && (
            <div className="rounded-2xl border border-dashed border-border bg-card p-8 sm:p-12 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <BookOpen className="h-6 w-6" />
              </div>
              <h3 className="mt-4 text-lg font-extrabold text-foreground">Belum Ada Artikel</h3>
              <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
                Bagikan tips perawatan mobil atau panduan teknis bengkel agar lebih dipercaya calon
                pelanggan.
              </p>
              <Button
                type="button"
                variant="signal"
                onClick={startNewArticle}
                className="mt-5 min-h-11 font-bold gap-1.5 px-5"
              >
                <Plus className="h-4 w-4" /> Tulis Artikel Pertama
              </Button>
            </div>
          )}

          {!isLoading && !isError && list.length > 0 && filteredList.length === 0 && (
            <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center text-muted-foreground text-sm">
              Tidak ada artikel dengan status &quot;
              {ARTICLE_STATUS[filterStatus]?.label ?? filterStatus}&quot;.
            </div>
          )}

          {!isLoading && !isError && filteredList.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2">
              {filteredList.map((a) => {
                const statusCfg = ARTICLE_STATUS[a.status] ?? DEFAULT_ARTICLE_STATUS;
                const canDelete = a.status === "draft" || a.status === "rejected";
                const excerpt = stripMarkdownExcerpt(a.content, 120);

                return (
                  <article
                    key={a.id}
                    className="flex flex-col justify-between rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-4"
                  >
                    <div className="space-y-3 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center rounded-lg border px-2.5 py-0.5 text-xs font-bold ${statusCfg.className}`}
                        >
                          {statusCfg.label}
                          {a.status === "published"
                            ? ` · ${a.visibility === "public" ? "Semua" : "Anggota"}`
                            : ""}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {new Date(a.created_at).toLocaleDateString("id-ID", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </span>
                      </div>

                      {a.cover_url && (
                        <div className="aspect-video w-full overflow-hidden rounded-xl border border-border/60 bg-muted/20">
                          <img
                            src={a.cover_url}
                            alt={`Sampul ${a.title}`}
                            className="h-full w-full object-cover"
                          />
                        </div>
                      )}

                      <div className="min-w-0">
                        <h3 className="font-extrabold text-base leading-snug line-clamp-2 break-words text-foreground">
                          {a.title}
                        </h3>
                        <p className="mt-1.5 line-clamp-2 text-xs text-muted-foreground leading-relaxed break-words">
                          {excerpt || "Belum ada isi ringkasan."}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-3 border-t pt-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {a.article_categories?.name && (
                          <span className="rounded-md bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                            {a.article_categories.name}
                          </span>
                        )}
                        {Array.isArray(a.tags) &&
                          a.tags.map((t: string) => (
                            <span
                              key={t}
                              className="rounded-md bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-secondary-foreground"
                            >
                              #{t}
                            </span>
                          ))}
                      </div>

                      {a.admin_note && (
                        <div className="flex items-start gap-2 rounded-xl bg-muted/50 p-3 text-xs text-muted-foreground border border-border">
                          <AlertCircle className="h-4 w-4 text-signal shrink-0 mt-0.5" />
                          <div className="min-w-0 break-words">
                            <span className="font-bold text-foreground">Catatan Admin:</span>{" "}
                            {a.admin_note}
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/60">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => startEdit(a)}
                          className="gap-1.5 text-xs font-bold min-h-11 sm:min-h-9 px-3.5"
                        >
                          <Edit3 className="h-3.5 w-3.5 text-primary" /> Edit
                        </Button>

                        {canDelete ? (
                          <Button
                            type="button"
                            variant="ghost"
                            onClick={() => setArticleToDelete(a)}
                            className="gap-1.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive min-h-11 sm:min-h-9 px-3.5"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Hapus
                          </Button>
                        ) : (
                          <span
                            className="inline-flex items-center gap-1 text-[11px] text-muted-foreground"
                            title="Artikel yang sedang ditinjau atau sudah terbit tidak dapat dihapus sepihak. Hubungi admin jika perlu penghapusan."
                          >
                            <Info className="h-3.5 w-3.5 shrink-0" /> Hubungi admin untuk hapus
                          </span>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {sub === "write" && (
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void submitArticle("pending");
          }}
          className="space-y-5 sm:space-y-6 rounded-2xl border border-border bg-card p-4 sm:p-7"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b pb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-black text-primary">
                  {editingArticle ? "Edit Artikel" : "Tulis Artikel Baru"}
                </h2>
                {editingArticle && (
                  <span
                    className={`inline-flex items-center rounded-lg border px-2.5 py-0.5 text-xs font-bold ${
                      (ARTICLE_STATUS[editingArticle.status] ?? DEFAULT_ARTICLE_STATUS).className
                    }`}
                  >
                    {(ARTICLE_STATUS[editingArticle.status] ?? DEFAULT_ARTICLE_STATUS).label}
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {editingArticle
                  ? "Simpan sebagai draf pribadi atau ajukan ulang perubahan ke admin PPBMR."
                  : "Anda dapat menyimpan tulisan sebagai draf dulu, atau langsung mengirimkannya ke antrean review admin."}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-muted/30 p-3.5 text-xs text-muted-foreground flex items-start gap-2.5">
            <Info className="h-4 w-4 text-primary shrink-0 mt-0.5" />
            <div>
              <strong className="text-foreground">Alur Publikasi:</strong>{" "}
              <strong>Simpan sebagai Draf</strong> menyimpan tulisan secara pribadi dan bisa dihapus
              kapan saja. <strong>Kirim ke Admin</strong> memasukkan artikel ke antrean moderasi
              (artikel yang sedang ditinjau atau sudah terbit hanya bisa dihapus melalui admin).
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <Label htmlFor="art-title" className="mb-1.5 block text-xs font-bold">
                Judul Artikel *
              </Label>
              <Input
                id="art-title"
                placeholder="Contoh: Tips Merawat Sistem AC Mobil Agar Tetap Dingin Maksimal"
                value={title}
                aria-invalid={Boolean(fieldErrors["title"])}
                onChange={(e) => {
                  setFieldErrors((prev) => ({ ...prev, title: undefined }));
                  setTitle(e.target.value);
                }}
                className="text-base min-h-11"
              />
              <FieldError message={fieldErrors["title"]} />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="art-category" className="mb-1.5 block text-xs font-bold">
                  Kategori Utama *
                </Label>
                <select
                  id="art-category"
                  value={categoryId}
                  aria-invalid={Boolean(fieldErrors["category_id"])}
                  onChange={(e) => {
                    setFieldErrors((prev) => ({ ...prev, category_id: undefined }));
                    setCategoryId(e.target.value);
                  }}
                  className="flex min-h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="">Pilih Kategori...</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <FieldError message={fieldErrors["category_id"]} />
              </div>

              <div>
                <Label className="mb-1.5 block text-xs font-bold">
                  Tags Terkait (Maksimal 10 tag)
                </Label>
                <TagInput
                  value={tags}
                  onChange={(next) => {
                    setFieldErrors((prev) => clearFieldErrorKey(prev, "tags"));
                    setTags(next);
                  }}
                  placeholder="Ketik tag, tekan Enter..."
                />
                <FieldError message={getFieldError(fieldErrors, "tags")} />
              </div>
            </div>

            <div>
              <Label className="mb-1.5 block text-xs font-bold">
                Gambar Sampul / Banner (Opsional)
              </Label>
              <ImageUploader
                value={cover}
                onChange={(next) => {
                  setFieldErrors((prev) => ({ ...prev, cover_url: undefined }));
                  setCover(next);
                }}
                userId={uid}
              />
              <FieldError message={fieldErrors["cover_url"]} />
            </div>

            <div>
              <Label htmlFor="art-content" className="mb-1.5 block text-xs font-bold">
                Isi Konten Artikel *
              </Label>
              <MarkdownEditor
                id="art-content"
                value={content}
                ariaInvalid={Boolean(fieldErrors["content"])}
                onChange={(next) => {
                  setFieldErrors((prev) => ({ ...prev, content: undefined }));
                  setContent(next);
                }}
                rows={12}
                placeholder="Tulis artikel lengkap menggunakan toolbar pemformatan di atas..."
              />
              <FieldError message={fieldErrors["content"]} />
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3 pt-4 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={requestCancelEdit}
              disabled={isSubmitting}
              className="w-full sm:w-auto min-h-11"
            >
              Batal
            </Button>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={isSubmitting}
                onClick={() => void submitArticle("draft")}
                className="w-full sm:w-auto min-h-11 font-bold border-border"
              >
                {isSubmitting ? "Menyimpan…" : "Simpan sebagai Draf"}
              </Button>
              <Button
                type="button"
                variant="signal"
                disabled={isSubmitting}
                onClick={() => void submitArticle("pending")}
                className="w-full sm:w-auto min-h-11 font-bold px-6"
              >
                {isSubmitting
                  ? "Mengirim ke Admin…"
                  : editingArticle
                    ? "Perbarui & Ajukan ke Admin"
                    : "Kirim ke Admin"}
              </Button>
            </div>
          </div>
        </form>
      )}

      {/* Konfirmasi Hapus Artikel */}
      <AlertDialog
        open={!!articleToDelete}
        onOpenChange={(open) => !open && setArticleToDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Artikel Ini?</AlertDialogTitle>
            <AlertDialogDescription>
              Artikel &quot;{articleToDelete?.title}&quot; akan dihapus permanen beserta gambar
              sampulnya. Tindakan ini tidak dapat dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting} className="min-h-11 sm:min-h-10">
              Batal
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={isDeleting}
              onClick={(e) => {
                e.preventDefault();
                void confirmDelete();
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90 font-bold min-h-11 sm:min-h-10"
            >
              {isDeleting ? "Menghapus…" : "Ya, Hapus Permanen"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Konfirmasi Keluar Editor Artikel dengan Perubahan Belum Disimpan */}
      <AlertDialog open={discardDialogOpen} onOpenChange={setDiscardDialogOpen}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Abaikan Perubahan Artikel?</AlertDialogTitle>
            <AlertDialogDescription className="text-xs">
              Anda memiliki ketikan artikel yang belum disimpan. Jika kembali sekarang, perubahan
              tersebut akan hilang.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2">
            <AlertDialogCancel className="text-xs min-h-11 sm:min-h-10">
              Tetap Menulis
            </AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                setDiscardDialogOpen(false);
                resetEditorAndReturn();
              }}
              className="text-xs font-bold min-h-11 sm:min-h-10"
            >
              Abaikan Perubahan
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
