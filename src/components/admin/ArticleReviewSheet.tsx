import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Edit3, ExternalLink, Globe, Lock, Undo2, X } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { ARTICLE_STATUS_CONFIG } from "@/lib/admin-helpers";
import { ArticleAdminQuickEditSchema, ArticleModerationSchema } from "@/lib/schemas/article";
import { parseWithSchema } from "@/lib/schemas/common";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MarkdownEditor } from "@/components/MarkdownEditor";
import { MarkdownView } from "@/components/MarkdownView";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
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

export type AdminArticleItem = Tables<"articles"> & {
  workshops?: { name: string; logo_url: string | null; slug: string } | null;
  article_categories?: { name: string } | null;
};

export function ArticleReviewSheet({
  article,
  categories,
  open,
  onOpenChange,
  onArticleUpdated,
}: {
  article: AdminArticleItem | null;
  categories: Array<{ id: string; name: string }>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onArticleUpdated?: (updated: AdminArticleItem) => void;
}) {
  const qc = useQueryClient();
  const [note, setNote] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editCategoryId, setEditCategoryId] = useState("");
  const [editContent, setEditContent] = useState("");
  const [editErrors, setEditErrors] = useState<Record<string, string | undefined>>({});
  const [noteError, setNoteError] = useState<string | undefined>(undefined);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [isActing, setIsActing] = useState(false);
  const [confirmUnpublishOpen, setConfirmUnpublishOpen] = useState(false);

  useEffect(() => {
    if (article) {
      setNote(article.admin_note ?? "");
      setNoteError(undefined);
      setIsEditing(false);
      setEditTitle(article.title);
      setEditCategoryId(article.category_id ?? "");
      setEditContent(article.content);
      setEditErrors({});
    }
  }, [article]);

  if (!article) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="right" className="w-full sm:max-w-2xl" />
      </Sheet>
    );
  }

  const currentArticle = article;
  const statusCfg =
    ARTICLE_STATUS_CONFIG[currentArticle.status] ?? ARTICLE_STATUS_CONFIG["pending"];

  async function saveQuickEdit() {
    const validation = parseWithSchema(ArticleAdminQuickEditSchema, {
      title: editTitle,
      category_id: editCategoryId,
      content: editContent,
    });
    if (!validation.ok) {
      setEditErrors(validation.fieldErrors);
      toast.error(validation.message);
      return;
    }

    setEditErrors({});
    setIsSavingEdit(true);
    const { error } = await supabase
      .from("articles")
      .update(validation.data)
      .eq("id", currentArticle.id);
    setIsSavingEdit(false);

    if (error) {
      toast.error(error.message);
      return;
    }

    const catObj = categories.find((c) => c.id === validation.data.category_id);
    const nextArticle: AdminArticleItem = {
      ...currentArticle,
      title: validation.data.title,
      category_id: validation.data.category_id,
      content: validation.data.content,
      article_categories: catObj ? { name: catObj.name } : null,
    };

    onArticleUpdated?.(nextArticle);
    setIsEditing(false);
    toast.success("Perubahan artikel berhasil disimpan.");
    qc.invalidateQueries({ queryKey: ["admin-articles"] });
    qc.invalidateQueries({ queryKey: ["admin-overview-pending-articles"] });
  }

  async function act(patch: {
    status: "published" | "rejected" | "pending";
    visibility?: "public" | "members";
  }) {
    const validation = parseWithSchema(ArticleModerationSchema, {
      status: patch.status,
      visibility: patch.visibility,
      admin_note: note,
    });
    if (!validation.ok) {
      setNoteError(validation.fieldErrors["admin_note"] ?? validation.message);
      toast.error(validation.message);
      return;
    }

    setNoteError(undefined);
    setIsActing(true);
    const { error } = await supabase
      .from("articles")
      .update(validation.data)
      .eq("id", currentArticle.id);
    setIsActing(false);

    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success(
      patch.status === "published"
        ? `Artikel diterbitkan untuk ${patch.visibility === "public" ? "Semua Pembaca" : "Khusus Anggota"}.`
        : patch.status === "rejected"
          ? "Artikel ditolak dengan catatan revisi untuk bengkel."
          : "Publikasi ditarik kembali ke antrean review.",
    );

    setConfirmUnpublishOpen(false);
    onOpenChange(false);
    qc.invalidateQueries({ queryKey: ["admin-articles"] });
    qc.invalidateQueries({ queryKey: ["admin-kpi-stats"] });
    qc.invalidateQueries({ queryKey: ["admin-pending-count"] });
    qc.invalidateQueries({ queryKey: ["admin-overview-pending-articles"] });
  }

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="right"
          className="w-full sm:max-w-2xl overflow-y-auto p-5 sm:p-7 flex flex-col gap-5"
        >
          <SheetHeader className="space-y-2 border-b border-border pb-4 pr-8 text-left">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span className="font-bold text-foreground">
                {currentArticle.workshops?.name ?? "Bengkel"}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {new Date(currentArticle.created_at).toLocaleDateString("id-ID", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </span>
              {currentArticle.article_categories?.name && (
                <span className="rounded-md bg-primary/10 px-2 py-0.5 font-semibold text-primary">
                  {currentArticle.article_categories.name}
                </span>
              )}
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusCfg?.className}`}
              >
                {statusCfg?.label}
                {currentArticle.status === "published"
                  ? ` · ${currentArticle.visibility === "public" ? "Publik" : "Anggota"}`
                  : ""}
              </span>
            </div>

            <SheetTitle className="text-xl sm:text-2xl font-black text-foreground leading-snug">
              {isEditing ? "Edit Ringan Artikel" : currentArticle.title}
            </SheetTitle>
            <SheetDescription className="text-xs text-muted-foreground">
              Baca isi artikel secara penuh sebelum menetapkan status publikasi atau memberi catatan
              revisi.
            </SheetDescription>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setIsEditing((v) => !v)}
                className="min-h-11 sm:min-h-8 gap-1.5 text-xs font-bold"
              >
                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                {isEditing ? "Kembali ke Pratinjau" : "Edit Ringan"}
              </Button>
              {currentArticle.status === "published" && (
                <Button
                  asChild
                  size="sm"
                  variant="ghost"
                  className="min-h-11 sm:min-h-8 gap-1.5 text-xs font-bold"
                >
                  <Link to="/artikel/$id" params={{ id: currentArticle.id }}>
                    Buka Halaman Publik <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </Button>
              )}
            </div>
          </SheetHeader>

          {isEditing ? (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="admin-edit-article-title" className="text-xs font-bold">
                  Judul Artikel
                </Label>
                <Input
                  id="admin-edit-article-title"
                  value={editTitle}
                  aria-invalid={Boolean(editErrors["title"])}
                  onChange={(e) => {
                    setEditErrors((prev) => ({ ...prev, title: undefined }));
                    setEditTitle(e.target.value);
                  }}
                />
                <FieldError message={editErrors["title"]} className="mt-0" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="admin-edit-article-category" className="text-xs font-bold">
                  Kategori
                </Label>
                <select
                  id="admin-edit-article-category"
                  value={editCategoryId}
                  aria-invalid={Boolean(editErrors["category_id"])}
                  onChange={(e) => {
                    setEditErrors((prev) => ({ ...prev, category_id: undefined }));
                    setEditCategoryId(e.target.value);
                  }}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="">Tanpa Kategori</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <FieldError message={editErrors["category_id"]} className="mt-0" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="admin-edit-article-content" className="text-xs font-bold">
                  Isi Artikel
                </Label>
                <MarkdownEditor
                  id="admin-edit-article-content"
                  value={editContent}
                  ariaInvalid={Boolean(editErrors["content"])}
                  onChange={(val) => {
                    setEditErrors((prev) => ({ ...prev, content: undefined }));
                    setEditContent(val);
                  }}
                  rows={10}
                />
                <FieldError message={editErrors["content"]} className="mt-0" />
              </div>
              <div className="flex flex-wrap justify-end gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsEditing(false)}
                  className="min-h-11 sm:min-h-9 text-xs font-bold"
                >
                  Batal
                </Button>
                <Button
                  type="button"
                  variant="signal"
                  disabled={isSavingEdit}
                  onClick={() => void saveQuickEdit()}
                  className="min-h-11 sm:min-h-9 text-xs font-bold"
                >
                  {isSavingEdit ? "Menyimpan..." : "Simpan Perubahan"}
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4 flex-1">
              {currentArticle.cover_url && (
                <div className="aspect-video w-full overflow-hidden rounded-2xl border border-border bg-muted/20">
                  <img
                    src={currentArticle.cover_url}
                    alt={`Sampul artikel ${currentArticle.title}`}
                    width={800}
                    height={450}
                    className="h-full w-full object-cover"
                  />
                </div>
              )}

              <div className="rounded-2xl border border-border bg-muted/15 p-4 sm:p-5">
                <MarkdownView content={currentArticle.content} />
              </div>

              {Array.isArray(currentArticle.tags) && currentArticle.tags.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-bold text-muted-foreground">Tag:</span>
                  {currentArticle.tags.map((t: string) => (
                    <span
                      key={t}
                      className="rounded-md bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground"
                    >
                      #{t}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Decision Panel */}
          <div className="border-t border-border pt-4 space-y-4 mt-auto">
            <div className="space-y-1.5">
              <Label htmlFor="article-review-note" className="text-xs font-bold text-foreground">
                Catatan Moderasi / Revisi (wajib diisi jika menolak)
              </Label>
              <Textarea
                id="article-review-note"
                rows={3}
                value={note}
                aria-invalid={Boolean(noteError)}
                onChange={(e) => {
                  setNoteError(undefined);
                  setNote(e.target.value);
                }}
                placeholder="Tulis alasan penolakan atau masukan perbaikan untuk pemilik bengkel..."
                className="text-xs resize-none"
              />
              <FieldError message={noteError} className="mt-0" />
            </div>

            <div className="flex flex-col gap-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="signal"
                  disabled={isActing}
                  onClick={() => void act({ status: "published", visibility: "public" })}
                  className="min-h-11 gap-1.5 text-xs font-bold"
                >
                  <Globe className="h-4 w-4" aria-hidden="true" />
                  Publish untuk Semua
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={isActing}
                  onClick={() => void act({ status: "published", visibility: "members" })}
                  className="min-h-11 gap-1.5 text-xs font-bold"
                >
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  Publish Khusus Anggota
                </Button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="destructive"
                    disabled={isActing}
                    onClick={() => void act({ status: "rejected" })}
                    className="min-h-11 sm:min-h-9 gap-1.5 text-xs font-bold"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                    Tolak Artikel
                  </Button>

                  {currentArticle.status === "published" && (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={isActing}
                      onClick={() => setConfirmUnpublishOpen(true)}
                      className="min-h-11 sm:min-h-9 gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-300 border-amber-500/30 hover:bg-amber-500/10"
                    >
                      <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Tarik Publikasi
                    </Button>
                  )}
                </div>

                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => onOpenChange(false)}
                  className="min-h-11 sm:min-h-9 text-xs font-bold"
                >
                  Tutup
                </Button>
              </div>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      <AlertDialog open={confirmUnpublishOpen} onOpenChange={setConfirmUnpublishOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Tarik Publikasi Artikel?</AlertDialogTitle>
            <AlertDialogDescription>
              Artikel &quot;{currentArticle.title}&quot; tidak lagi tampil untuk pembaca dan akan
              kembali ke antrean Menunggu Review.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isActing}>Batal</AlertDialogCancel>
            <AlertDialogAction
              disabled={isActing}
              onClick={(e) => {
                e.preventDefault();
                void act({ status: "pending" });
              }}
              className="font-bold"
            >
              {isActing ? "Memproses..." : "Ya, Tarik Publikasi"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
