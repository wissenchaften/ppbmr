import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  Building2,
  CheckCircle2,
  Download,
  Edit3,
  Loader2,
  MapPin,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { resolveMapsLink } from "@/lib/autofill.functions";
import { parseMapsLink } from "@/lib/maps";
import { executeResolveMaps, ResolveMapsInputSchema } from "@/lib/schemas/autofill";
import { clearFieldErrorKey, getFieldError, parseWithSchema } from "@/lib/schemas/common";
import { AdminWorkshopFormSchema } from "@/lib/schemas/workshop";
import {
  ADMIN_PAGE_SIZE,
  buildWorkshopsCsv,
  getWorkshopQualityFlags,
  paginateItems,
  slugifyText,
  WORKSHOP_AREAS,
  type AdminWorkshopsSub,
} from "@/lib/admin-helpers";
import { WorkshopApplications } from "@/components/admin/WorkshopApplications";
import { WorkshopOwners } from "@/components/admin/WorkshopOwners";
import { WorkshopLogo } from "@/components/WorkshopLogo";
import { ChipInput } from "@/components/ChipInput";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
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

const SUGGESTED_SERVICES = [
  "Ganti Oli & Filter",
  "Tune Up Mesin",
  "Spooring & Balancing",
  "Servis AC Mobil",
  "Perbaikan Kaki-kaki",
  "Overhaul Mesin",
  "Kelistrikan & Audio",
  "Rem & Kopling",
  "Cat & Body Repair",
];

interface WorkshopFormState {
  name: string;
  slug: string;
  area: string;
  address: string;
  maps_url: string;
  lat: string;
  lng: string;
  phone: string;
  whatsapp: string;
  hours: string;
  description: string;
  services: string[];
  sort_order: string;
  is_active: boolean;
}

const EMPTY_FORM: WorkshopFormState = {
  name: "",
  slug: "",
  area: "Kota Malang",
  address: "",
  maps_url: "",
  lat: "-7.9797",
  lng: "112.6304",
  phone: "",
  whatsapp: "",
  hours: "08.00-17.00",
  description: "",
  services: [],
  sort_order: "",
  is_active: true,
};

export function WorkshopManagement({
  activeSub,
  onSubChange,
  pendingApplicationsCount,
  unassignedCount,
}: {
  activeSub: AdminWorkshopsSub;
  onSubChange: (sub: AdminWorkshopsSub) => void;
  pendingApplicationsCount: number;
  unassignedCount: number;
}) {
  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Bengkel & Pemilik"
        description="Kelola data direktori bengkel anggota, verifikasi pengajuan pendaftaran baru, dan hubungkan akun pemilik."
      />

      <AdminSubNav
        ariaLabel="Sub menu bengkel dan pemilik"
        activeId={activeSub}
        onChange={onSubChange}
        items={[
          { id: "directory", label: "Daftar Bengkel" },
          { id: "applications", label: "Pengajuan Baru", badge: pendingApplicationsCount },
          { id: "owners", label: "Penugasan Pemilik", badge: unassignedCount },
        ]}
      />

      {activeSub === "applications" && <WorkshopApplications />}
      {activeSub === "owners" && <WorkshopOwners />}
      {activeSub === "directory" && <WorkshopDirectory />}
    </div>
  );
}

function WorkshopDirectory() {
  const qc = useQueryClient();
  const runResolveMaps = useServerFn(resolveMapsLink);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive" | "incomplete">(
    "all",
  );
  const [currentPage, setCurrentPage] = useState(1);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Tables<"workshops"> | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [form, setForm] = useState<WorkshopFormState>(EMPTY_FORM);
  const [isSaving, setIsSaving] = useState(false);
  const [resolvingMaps, setResolvingMaps] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string | undefined>>({});
  const [workshopToDelete, setWorkshopToDelete] = useState<Tables<"workshops"> | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const {
    data: workshops = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["admin-workshops-full"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("workshops")
        .select("*")
        .order("sort_order", { ascending: true, nullsFirst: false })
        .order("name");
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: profiles = [] } = useQuery({
    queryKey: ["admin-profiles"],
    queryFn: async () => (await supabase.from("profiles").select("id,email")).data ?? [],
  });

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter]);

  const ownerEmailMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of profiles) {
      if (p.email) map.set(p.id, p.email);
    }
    return map;
  }, [profiles]);

  const counts = useMemo(
    () => ({
      all: workshops.length,
      active: workshops.filter((w) => w.is_active !== false).length,
      inactive: workshops.filter((w) => w.is_active === false).length,
      incomplete: workshops.filter((w) => !getWorkshopQualityFlags(w).isComplete).length,
    }),
    [workshops],
  );

  const filtered = useMemo(() => {
    return workshops.filter((w) => {
      if (statusFilter === "active" && w.is_active === false) return false;
      if (statusFilter === "inactive" && w.is_active !== false) return false;
      if (statusFilter === "incomplete" && getWorkshopQualityFlags(w).isComplete) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${w.name} ${w.address} ${w.area} ${w.slug}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [workshops, statusFilter, searchQuery]);

  const paginated = useMemo(
    () => paginateItems(filtered, currentPage, ADMIN_PAGE_SIZE),
    [filtered, currentPage],
  );

  function invalidateAll() {
    qc.invalidateQueries({ queryKey: ["admin-workshops-full"] });
    qc.invalidateQueries({ queryKey: ["admin-workshops"] });
    qc.invalidateQueries({ queryKey: ["admin-kpi-stats"] });
    qc.invalidateQueries({ queryKey: ["workshops"] });
    qc.invalidateQueries({ queryKey: ["admin-workshop-applications"] });
    qc.invalidateQueries({ queryKey: ["admin-workshop-applications-pending-count"] });
    qc.invalidateQueries({ queryKey: ["admin-overview-pending-apps"] });
    qc.invalidateQueries({ queryKey: ["admin-access-workshops"] });
    qc.invalidateQueries({ queryKey: ["admin-audit-logs"] });
    qc.invalidateQueries({ queryKey: ["my-workshop-applications"] });
    qc.invalidateQueries({ queryKey: ["my-workshops"] });
  }

  function handleExportCsv() {
    const csv = buildWorkshopsCsv(filtered, ownerEmailMap);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `ppbmr-bengkel-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success(`Berhasil mengekspor ${filtered.length} data bengkel ke CSV.`);
  }

  function openCreate() {
    setEditing(null);
    setSlugTouched(false);
    setFieldErrors({});
    setForm(EMPTY_FORM);
    setIsDialogOpen(true);
  }

  function openEdit(w: Tables<"workshops">) {
    setEditing(w);
    setSlugTouched(true);
    setFieldErrors({});
    setForm({
      name: w.name,
      slug: w.slug,
      area: w.area,
      address: w.address,
      maps_url: w.maps_url ?? "",
      lat: String(w.lat),
      lng: String(w.lng),
      phone: w.phone ?? "",
      whatsapp: w.whatsapp ?? "",
      hours: w.hours ?? "",
      description: w.description ?? "",
      services: Array.isArray(w.services) ? w.services : [],
      sort_order: w.sort_order != null ? String(w.sort_order) : "",
      is_active: w.is_active !== false,
    });
    setIsDialogOpen(true);
  }

  async function handleDetectCoords() {
    const raw = form.maps_url.trim();
    if (!raw) return;

    const validation = parseWithSchema(ResolveMapsInputSchema, { mapsUrl: raw });
    if (!validation.ok) {
      setFieldErrors((prev) => ({
        ...prev,
        maps_url: validation.fieldErrors["mapsUrl"] ?? validation.message,
      }));
      toast.error(validation.message);
      return;
    }

    setFieldErrors((prev) => ({ ...prev, maps_url: undefined }));
    const localPt = parseMapsLink(validation.data.mapsUrl);
    if (localPt) {
      setForm((prev) => ({ ...prev, lat: String(localPt.lat), lng: String(localPt.lng) }));
      setFieldErrors((prev) => ({ ...prev, lat: undefined, lng: undefined }));
      toast.success("Koordinat berhasil dideteksi dari tautan Maps.");
      return;
    }

    setResolvingMaps(true);
    const result = await executeResolveMaps(
      validation.data.mapsUrl,
      (input) => runResolveMaps(input),
      "Gagal mengurai tautan Maps.",
    );
    setResolvingMaps(false);

    if (!result.ok) {
      setFieldErrors((prev) => ({
        ...prev,
        maps_url: result.fieldErrors["mapsUrl"] ?? result.message,
      }));
      toast.error(result.message);
      return;
    }

    const res = result.data;
    if (res.lat != null && res.lng != null) {
      setForm((prev) => ({
        ...prev,
        lat: String(res.lat),
        lng: String(res.lng),
        name: prev.name.trim() ? prev.name : (res.placeName ?? prev.name),
      }));
      setFieldErrors((prev) => ({ ...prev, lat: undefined, lng: undefined }));
      toast.success("Koordinat titik bengkel berhasil dideteksi.");
    } else {
      toast.error("Koordinat tidak ditemukan pada tautan Maps tersebut.");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const validation = parseWithSchema(AdminWorkshopFormSchema, {
      ...form,
      slug: form.slug.trim() ? form.slug.trim() : slugifyText(form.name),
    });
    if (!validation.ok) {
      setFieldErrors(validation.fieldErrors);
      toast.error(validation.message);
      return;
    }

    setFieldErrors({});
    const payload = validation.data;

    setIsSaving(true);
    const { error } = editing
      ? await supabase.from("workshops").update(payload).eq("id", editing.id)
      : await supabase.from("workshops").insert(payload);
    setIsSaving(false);

    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success(
      editing
        ? `Data "${payload.name}" berhasil diperbarui.`
        : `Bengkel "${payload.name}" berhasil ditambahkan.`,
    );
    setIsDialogOpen(false);
    invalidateAll();
  }

  async function toggleActive(w: Tables<"workshops">) {
    const nextActive = w.is_active === false;
    const { error } = await supabase
      .from("workshops")
      .update({ is_active: nextActive })
      .eq("id", w.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(
      nextActive ? `"${w.name}" diaktifkan kembali.` : `"${w.name}" dinonaktifkan dari direktori.`,
    );
    invalidateAll();
  }

  async function confirmDelete() {
    if (!workshopToDelete) return;
    setIsDeleting(true);
    const { error } = await supabase.from("workshops").delete().eq("id", workshopToDelete.id);
    setIsDeleting(false);

    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success(`Bengkel "${workshopToDelete.name}" berhasil dihapus.`);
    setWorkshopToDelete(null);
    invalidateAll();
  }

  const hasActiveFilter = Boolean(searchQuery.trim()) || statusFilter !== "all";

  return (
    <div className="space-y-4">
      <div className="space-y-3.5 rounded-2xl border border-border bg-card p-4 shadow-2xs">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              aria-label="Cari bengkel"
              placeholder="Cari nama bengkel, alamat, wilayah, atau slug..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 text-sm h-11 sm:h-10"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              onClick={handleExportCsv}
              disabled={filtered.length === 0}
              size="sm"
              variant="outline"
              className="min-h-11 sm:min-h-10 gap-1.5 font-bold text-xs"
            >
              <Download className="h-4 w-4" aria-hidden="true" /> Ekspor CSV
            </Button>
            <Button
              type="button"
              onClick={openCreate}
              size="sm"
              variant="signal"
              className="min-h-11 sm:min-h-10 gap-1.5 font-bold text-xs"
            >
              <Plus className="h-4 w-4" aria-hidden="true" /> Tambah Bengkel
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "all", label: "Semua", count: counts.all },
              { id: "active", label: "Aktif di Direktori", count: counts.active },
              { id: "inactive", label: "Nonaktif", count: counts.inactive },
              { id: "incomplete", label: "Data Belum Lengkap", count: counts.incomplete },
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
      </div>

      {isLoading && <AdminLoadingState label="Memuat daftar bengkel..." />}

      {!isLoading && isError && (
        <AdminErrorState
          message="Gagal mengambil daftar bengkel dari server."
          onRetry={() => void refetch()}
        />
      )}

      {!isLoading && !isError && filtered.length === 0 && (
        <AdminEmptyState
          icon={<Building2 className="h-5 w-5" aria-hidden="true" />}
          title={
            hasActiveFilter
              ? "Tidak ada bengkel yang cocok dengan filter"
              : "Belum ada bengkel terdaftar"
          }
          description={
            hasActiveFilter
              ? "Coba ubah kata kunci pencarian atau reset filter untuk menampilkan semua bengkel."
              : "Tambahkan bengkel anggota baru menggunakan tombol Tambah Bengkel di atas."
          }
          action={
            hasActiveFilter ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setSearchQuery("");
                  setStatusFilter("all");
                }}
                className="min-h-11 sm:min-h-9 text-xs font-bold"
              >
                Reset Filter
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="signal"
                onClick={openCreate}
                className="min-h-11 sm:min-h-9 text-xs font-bold"
              >
                Tambah Bengkel Pertama
              </Button>
            )
          }
        />
      )}

      {!isLoading && !isError && paginated.items.length > 0 && (
        <>
          {/* Desktop 4-Column Clean Table */}
          <div className="hidden md:block rounded-2xl border border-border bg-card shadow-2xs overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className="w-[42%] font-bold text-xs text-foreground">
                    Bengkel
                  </TableHead>
                  <TableHead className="font-bold text-xs text-foreground">
                    Kelengkapan Profil
                  </TableHead>
                  <TableHead className="font-bold text-xs text-foreground">
                    Status Direktori
                  </TableHead>
                  <TableHead className="text-right font-bold text-xs text-foreground">
                    Aksi
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginated.items.map((w) => {
                  const isActive = w.is_active !== false;
                  const quality = getWorkshopQualityFlags(w);
                  return (
                    <TableRow key={w.id} className={!isActive ? "opacity-75" : undefined}>
                      <TableCell className="py-3.5">
                        <div className="flex items-center gap-3 min-w-0">
                          <WorkshopLogo
                            name={w.name}
                            url={w.logo_url}
                            className="h-10 w-10 shrink-0 text-xs"
                          />
                          <div className="min-w-0 space-y-0.5">
                            <p className="font-extrabold text-sm text-foreground truncate">
                              {w.name}
                            </p>
                            <p className="text-xs text-muted-foreground truncate">
                              {w.area}
                              {w.sort_order != null ? ` · Urutan #${w.sort_order}` : ""}
                            </p>
                          </div>
                        </div>
                      </TableCell>

                      <TableCell className="py-3.5">
                        {quality.isComplete ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Profil Lengkap
                          </span>
                        ) : (
                          <span className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                            Kurang: {quality.missingLabels.join(", ")}
                          </span>
                        )}
                      </TableCell>

                      <TableCell className="py-3.5">
                        <div className="flex items-center gap-2">
                          <Switch
                            checked={isActive}
                            onCheckedChange={() => void toggleActive(w)}
                            aria-label={`Aktifkan atau nonaktifkan ${w.name}`}
                          />
                          <span className="text-xs font-semibold text-foreground">
                            {isActive ? "Aktif" : "Nonaktif"}
                          </span>
                        </div>
                      </TableCell>

                      <TableCell className="py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => openEdit(w)}
                            className="h-9 gap-1 text-xs font-bold"
                          >
                            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" /> Edit
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => setWorkshopToDelete(w)}
                            aria-label={`Hapus bengkel ${w.name}`}
                            className="h-9 w-9 p-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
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
            {paginated.items.map((w) => {
              const isActive = w.is_active !== false;
              const quality = getWorkshopQualityFlags(w);
              return (
                <div
                  key={w.id}
                  className="rounded-2xl border border-border bg-card p-4 shadow-2xs space-y-3"
                >
                  <div className="flex items-start gap-3">
                    <WorkshopLogo
                      name={w.name}
                      url={w.logo_url}
                      className="h-11 w-11 shrink-0 text-xs"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="font-extrabold text-sm text-foreground">{w.name}</p>
                      <p className="text-xs text-muted-foreground">{w.area}</p>
                      {quality.isComplete ? (
                        <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                          Profil Lengkap
                        </p>
                      ) : (
                        <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                          Kurang: {quality.missingLabels.join(", ")}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-border">
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={isActive}
                        onCheckedChange={() => void toggleActive(w)}
                        aria-label={`Aktifkan atau nonaktifkan ${w.name}`}
                      />
                      <span className="text-xs font-semibold text-foreground">
                        {isActive ? "Aktif" : "Nonaktif"}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => openEdit(w)}
                        className="min-h-11 px-3.5 gap-1.5 text-xs font-bold"
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" /> Edit
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setWorkshopToDelete(w)}
                        aria-label={`Hapus bengkel ${w.name}`}
                        className="min-h-11 min-w-11 p-0 text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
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
            itemLabel="bengkel"
            onPageChange={setCurrentPage}
          />
        </>
      )}

      {/* Add / Edit Workshop Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto p-6">
          <DialogHeader>
            <DialogTitle className="text-xl font-black">
              {editing ? `Edit Bengkel: ${editing.name}` : "Tambah Bengkel Baru"}
            </DialogTitle>
          </DialogHeader>

          <form noValidate onSubmit={handleSubmit} className="space-y-4 pt-2">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="ws-name" className="mb-1.5 block text-xs font-bold">
                  Nama Bengkel *
                </Label>
                <Input
                  id="ws-name"
                  value={form.name}
                  aria-invalid={Boolean(fieldErrors["name"])}
                  onChange={(e) => {
                    const nextName = e.target.value;
                    setFieldErrors((prev) => ({
                      ...prev,
                      name: undefined,
                      ...(slugTouched ? {} : { slug: undefined }),
                    }));
                    setForm((prev) => ({
                      ...prev,
                      name: nextName,
                      slug: slugTouched ? prev.slug : slugifyText(nextName),
                    }));
                  }}
                  placeholder="Contoh: Bengkel Maju Jaya"
                  className="text-sm"
                />
                <FieldError message={fieldErrors["name"]} />
              </div>

              <div>
                <Label htmlFor="ws-slug" className="mb-1.5 block text-xs font-bold">
                  Slug URL *
                </Label>
                <Input
                  id="ws-slug"
                  value={form.slug}
                  aria-invalid={Boolean(fieldErrors["slug"])}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setFieldErrors((prev) => ({ ...prev, slug: undefined }));
                    setForm((prev) => ({ ...prev, slug: e.target.value }));
                  }}
                  placeholder="bengkel-maju-jaya"
                  className="text-sm font-mono"
                />
                <FieldError message={fieldErrors["slug"]} />
              </div>

              <div>
                <Label htmlFor="ws-area" className="mb-1.5 block text-xs font-bold">
                  Wilayah *
                </Label>
                <select
                  id="ws-area"
                  value={form.area}
                  aria-invalid={Boolean(fieldErrors["area"])}
                  onChange={(e) => {
                    setFieldErrors((prev) => ({ ...prev, area: undefined }));
                    setForm((prev) => ({ ...prev, area: e.target.value }));
                  }}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {WORKSHOP_AREAS.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
                <FieldError message={fieldErrors["area"]} />
              </div>

              <div>
                <Label htmlFor="ws-order" className="mb-1.5 block text-xs font-bold">
                  Urutan Tampil (Opsional, angka kecil di atas)
                </Label>
                <Input
                  id="ws-order"
                  type="number"
                  value={form.sort_order}
                  aria-invalid={Boolean(fieldErrors["sort_order"])}
                  onChange={(e) => {
                    setFieldErrors((prev) => ({ ...prev, sort_order: undefined }));
                    setForm((prev) => ({ ...prev, sort_order: e.target.value }));
                  }}
                  placeholder="Contoh: 1"
                  className="text-sm"
                />
                <FieldError message={fieldErrors["sort_order"]} />
              </div>

              <div className="sm:col-span-2">
                <Label htmlFor="ws-address" className="mb-1.5 block text-xs font-bold">
                  Alamat Lengkap *
                </Label>
                <Input
                  id="ws-address"
                  value={form.address}
                  aria-invalid={Boolean(fieldErrors["address"])}
                  onChange={(e) => {
                    setFieldErrors((prev) => ({ ...prev, address: undefined }));
                    setForm((prev) => ({ ...prev, address: e.target.value }));
                  }}
                  placeholder="Jl. Raya ..."
                  className="text-sm"
                />
                <FieldError message={fieldErrors["address"]} />
              </div>

              <div className="sm:col-span-2 space-y-2">
                <Label htmlFor="ws-maps-url" className="block text-xs font-bold">
                  Link Google Maps
                </Label>
                <div className="flex gap-2">
                  <Input
                    id="ws-maps-url"
                    value={form.maps_url}
                    aria-invalid={Boolean(fieldErrors["maps_url"])}
                    onChange={(e) => {
                      setFieldErrors((prev) => ({ ...prev, maps_url: undefined }));
                      setForm((prev) => ({ ...prev, maps_url: e.target.value }));
                    }}
                    placeholder="https://maps.app.goo.gl/..."
                    className="text-xs flex-1"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={resolvingMaps || !form.maps_url.trim()}
                    onClick={() => void handleDetectCoords()}
                    className="shrink-0 gap-1.5 text-xs font-bold"
                  >
                    {resolvingMaps ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <MapPin className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    )}
                    Deteksi Titik
                  </Button>
                </div>
                <FieldError message={fieldErrors["maps_url"]} className="mt-0" />
              </div>

              <div>
                <Label htmlFor="ws-lat" className="mb-1.5 block text-xs font-bold">
                  Latitude *
                </Label>
                <Input
                  id="ws-lat"
                  type="number"
                  step="any"
                  value={form.lat}
                  aria-invalid={Boolean(fieldErrors["lat"])}
                  onChange={(e) => {
                    setFieldErrors((prev) => ({ ...prev, lat: undefined }));
                    setForm((prev) => ({ ...prev, lat: e.target.value }));
                  }}
                  className="text-xs font-mono"
                />
                <FieldError message={fieldErrors["lat"]} />
              </div>

              <div>
                <Label htmlFor="ws-lng" className="mb-1.5 block text-xs font-bold">
                  Longitude *
                </Label>
                <Input
                  id="ws-lng"
                  type="number"
                  step="any"
                  value={form.lng}
                  aria-invalid={Boolean(fieldErrors["lng"])}
                  onChange={(e) => {
                    setFieldErrors((prev) => ({ ...prev, lng: undefined }));
                    setForm((prev) => ({ ...prev, lng: e.target.value }));
                  }}
                  className="text-xs font-mono"
                />
                <FieldError message={fieldErrors["lng"]} />
              </div>

              <div>
                <Label htmlFor="ws-phone" className="mb-1.5 block text-xs font-bold">
                  Telepon
                </Label>
                <Input
                  id="ws-phone"
                  value={form.phone}
                  aria-invalid={Boolean(fieldErrors["phone"])}
                  onChange={(e) => {
                    setFieldErrors((prev) => ({ ...prev, phone: undefined }));
                    setForm((prev) => ({ ...prev, phone: e.target.value }));
                  }}
                  placeholder="0812..."
                  className="text-xs"
                />
                <FieldError message={fieldErrors["phone"]} />
              </div>

              <div>
                <Label htmlFor="ws-wa" className="mb-1.5 block text-xs font-bold">
                  WhatsApp
                </Label>
                <Input
                  id="ws-wa"
                  value={form.whatsapp}
                  aria-invalid={Boolean(fieldErrors["whatsapp"])}
                  onChange={(e) => {
                    setFieldErrors((prev) => ({ ...prev, whatsapp: undefined }));
                    setForm((prev) => ({ ...prev, whatsapp: e.target.value }));
                  }}
                  placeholder="0812... atau https://wa.me/62..."
                  className="text-xs"
                />
                <FieldError message={fieldErrors["whatsapp"]} />
              </div>

              <div>
                <Label htmlFor="ws-hours" className="mb-1.5 block text-xs font-bold">
                  Jam Operasional
                </Label>
                <Input
                  id="ws-hours"
                  value={form.hours}
                  aria-invalid={Boolean(fieldErrors["hours"])}
                  onChange={(e) => {
                    setFieldErrors((prev) => ({ ...prev, hours: undefined }));
                    setForm((prev) => ({ ...prev, hours: e.target.value }));
                  }}
                  placeholder="08.00-17.00"
                  className="text-xs"
                />
                <FieldError message={fieldErrors["hours"]} />
              </div>

              <div>
                <Label htmlFor="ws-desc" className="mb-1.5 block text-xs font-bold">
                  Deskripsi Singkat
                </Label>
                <Input
                  id="ws-desc"
                  value={form.description}
                  aria-invalid={Boolean(fieldErrors["description"])}
                  onChange={(e) => {
                    setFieldErrors((prev) => ({ ...prev, description: undefined }));
                    setForm((prev) => ({ ...prev, description: e.target.value }));
                  }}
                  placeholder="Spesialis servis mobil..."
                  className="text-xs"
                />
                <FieldError message={fieldErrors["description"]} />
              </div>

              <div className="sm:col-span-2 space-y-1.5">
                <Label className="block text-xs font-bold">Layanan Unggulan</Label>
                <ChipInput
                  items={form.services}
                  onChange={(items) => {
                    setFieldErrors((prev) => clearFieldErrorKey(prev, "services"));
                    setForm((prev) => ({ ...prev, services: items }));
                  }}
                  suggestions={SUGGESTED_SERVICES}
                />
                <FieldError message={getFieldError(fieldErrors, "services")} />
              </div>

              <div className="sm:col-span-2 flex items-center justify-between rounded-xl border border-border bg-muted/30 p-3">
                <div>
                  <span className="text-xs font-bold text-foreground block">
                    Tampilkan di Direktori Publik
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    Nonaktifkan jika bengkel sementara tutup atau nonaktif.
                  </span>
                </div>
                <Switch
                  checked={form.is_active}
                  onCheckedChange={(checked) =>
                    setForm((prev) => ({ ...prev, is_active: checked }))
                  }
                  aria-label="Tampilkan di direktori publik"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-border pt-4">
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                Batal
              </Button>
              <Button type="submit" variant="signal" disabled={isSaving} className="font-bold">
                {isSaving ? "Menyimpan..." : editing ? "Simpan Perubahan" : "Simpan Bengkel"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Workshop Confirmation */}
      <AlertDialog
        open={!!workshopToDelete}
        onOpenChange={(open) => !open && setWorkshopToDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Bengkel Permanen?</AlertDialogTitle>
            <AlertDialogDescription>
              Bengkel &quot;{workshopToDelete?.name}&quot; beserta seluruh artikel dan riwayat
              pengajuan yang terhubung akan dihapus secara permanen. Jika hanya ingin menyembunyikan
              sementara, gunakan sakelar Nonaktif.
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
