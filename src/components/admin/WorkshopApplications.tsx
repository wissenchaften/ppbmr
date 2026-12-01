import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  MapPin,
  Phone,
  Store,
  XCircle,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { resolveMapsLink } from "@/lib/autofill.functions";
import { parseMapsLink } from "@/lib/maps";
import { ADMIN_PAGE_SIZE, paginateItems } from "@/lib/admin-helpers";
import { ApproveApplicationRpcSchema, RejectApplicationSchema } from "@/lib/schemas/admin";
import { parseWithSchema } from "@/lib/schemas/common";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field-error";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
  AdminPagination,
} from "@/components/admin/AdminLayoutPrimitives";

export function WorkshopApplications() {
  const qc = useQueryClient();
  const runResolveMaps = useServerFn(resolveMapsLink);

  const [statusFilter, setStatusFilter] = useState<"pending" | "approved" | "rejected" | "all">(
    "pending",
  );
  const [currentPage, setCurrentPage] = useState(1);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [noteErrors, setNoteErrors] = useState<Record<string, string | undefined>>({});
  const [actingId, setActingId] = useState<string | null>(null);
  const [pendingReject, setPendingReject] = useState<{
    id: string;
    workshopName: string;
    note: string;
  } | null>(null);

  const {
    data: applications = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["admin-workshop-applications"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("workshop_applications")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: profiles = [] } = useQuery({
    queryKey: ["admin-profiles"],
    queryFn: async () => (await supabase.from("profiles").select("id,email,full_name")).data ?? [],
  });

  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter]);

  const profileMap = useMemo(() => {
    const map = new Map<string, { email: string | null; full_name: string | null }>();
    for (const p of profiles) {
      map.set(p.id, { email: p.email, full_name: p.full_name });
    }
    return map;
  }, [profiles]);

  const counts = useMemo(
    () => ({
      all: applications.length,
      pending: applications.filter((a) => a.status === "pending").length,
      approved: applications.filter((a) => a.status === "approved").length,
      rejected: applications.filter((a) => a.status === "rejected").length,
    }),
    [applications],
  );

  const filtered = useMemo(
    () =>
      statusFilter === "all" ? applications : applications.filter((a) => a.status === statusFilter),
    [applications, statusFilter],
  );

  const paginated = useMemo(
    () => paginateItems(filtered, currentPage, ADMIN_PAGE_SIZE),
    [filtered, currentPage],
  );

  async function handleApprove(app: (typeof applications)[number]) {
    setActingId(app.id);
    let lat = app.lat;
    let lng = app.lng;

    if ((lat == null || lng == null) && app.maps_url?.trim()) {
      const localPt = parseMapsLink(app.maps_url);
      if (localPt) {
        lat = localPt.lat;
        lng = localPt.lng;
      } else {
        try {
          const resolved = await runResolveMaps({ data: { mapsUrl: app.maps_url.trim() } });
          if (resolved.lat != null && resolved.lng != null) {
            lat = resolved.lat;
            lng = resolved.lng;
          }
        } catch {
          /* gunakan fallback server jika link gagal diurai */
        }
      }
    }

    const validation = parseWithSchema(ApproveApplicationRpcSchema, {
      _application_id: app.id,
      _lat: lat ?? null,
      _lng: lng ?? null,
    });
    if (!validation.ok) {
      setActingId(null);
      toast.error(validation.message);
      return;
    }

    const { error } = await supabase.rpc("approve_workshop_application", validation.data);
    setActingId(null);

    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success(`Pengajuan "${app.workshop_name}" disetujui dan bengkel telah diaktifkan!`);
    qc.invalidateQueries({ queryKey: ["admin-workshop-applications"] });
    qc.invalidateQueries({ queryKey: ["admin-workshop-applications-pending-count"] });
    qc.invalidateQueries({ queryKey: ["admin-overview-pending-apps"] });
    qc.invalidateQueries({ queryKey: ["admin-workshops-full"] });
    qc.invalidateQueries({ queryKey: ["admin-workshops"] });
    qc.invalidateQueries({ queryKey: ["admin-kpi-stats"] });
    qc.invalidateQueries({ queryKey: ["workshops"] });
  }

  function requestReject(appId: string, workshopName: string) {
    const validation = parseWithSchema(RejectApplicationSchema, {
      admin_note: notes[appId] ?? "",
    });
    if (!validation.ok) {
      setNoteErrors((prev) => ({ ...prev, [appId]: validation.message }));
      toast.error(validation.message);
      return;
    }
    setNoteErrors((prev) => ({ ...prev, [appId]: undefined }));
    setPendingReject({ id: appId, workshopName, note: validation.data.admin_note });
  }

  async function confirmReject() {
    if (!pendingReject) return;
    const validation = parseWithSchema(RejectApplicationSchema, {
      admin_note: pendingReject.note,
    });
    if (!validation.ok) {
      toast.error(validation.message);
      return;
    }
    setActingId(pendingReject.id);
    const { error } = await supabase
      .from("workshop_applications")
      .update({ status: "rejected", admin_note: validation.data.admin_note })
      .eq("id", pendingReject.id);
    setActingId(null);

    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success(`Pengajuan "${pendingReject.workshopName}" ditolak dengan catatan.`);
    setPendingReject(null);
    qc.invalidateQueries({ queryKey: ["admin-workshop-applications"] });
    qc.invalidateQueries({ queryKey: ["admin-workshop-applications-pending-count"] });
    qc.invalidateQueries({ queryKey: ["admin-overview-pending-apps"] });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-border bg-card p-3.5 shadow-2xs">
        {(
          [
            { id: "pending", label: "Menunggu Review", count: counts.pending },
            { id: "approved", label: "Disetujui", count: counts.approved },
            { id: "rejected", label: "Ditolak", count: counts.rejected },
            { id: "all", label: "Semua", count: counts.all },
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

      {isLoading && <AdminLoadingState label="Memuat daftar pengajuan bengkel..." />}

      {!isLoading && isError && (
        <AdminErrorState
          message="Gagal mengambil data pengajuan bengkel baru."
          onRetry={() => void refetch()}
        />
      )}

      {!isLoading && !isError && filtered.length === 0 && (
        <AdminEmptyState
          icon={
            statusFilter === "pending" ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-700" aria-hidden="true" />
            ) : (
              <Store className="h-5 w-5" aria-hidden="true" />
            )
          }
          title={
            statusFilter === "pending"
              ? "Tidak ada pengajuan bengkel baru yang menunggu"
              : "Tidak ada pengajuan pada filter ini"
          }
          description={
            statusFilter === "pending"
              ? "Pengajuan pendaftaran bengkel yang dikirim oleh pengguna baru akan tampil di sini."
              : "Ubah filter status di atas untuk melihat pengajuan lainnya."
          }
          action={
            statusFilter !== "all" ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setStatusFilter("all")}
                className="min-h-11 sm:min-h-9 text-xs font-bold"
              >
                Lihat Semua Pengajuan
              </Button>
            ) : undefined
          }
        />
      )}

      {!isLoading && !isError && paginated.items.length > 0 && (
        <div className="space-y-4">
          {paginated.items.map((app) => {
            const applicant = profileMap.get(app.applicant_id);
            const isBusy = actingId === app.id;
            const noteInputId = `app-note-${app.id}`;

            return (
              <div
                key={app.id}
                className="rounded-2xl border border-border bg-card p-5 shadow-2xs grid gap-5 lg:grid-cols-12"
              >
                {/* Left: Applicant & Location Information */}
                <div className="lg:col-span-7 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border pb-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-black text-base text-foreground">
                          {app.workshop_name}
                        </h3>
                        <span className="rounded-md bg-secondary px-2 py-0.5 text-[11px] font-semibold text-secondary-foreground">
                          {app.area}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                            app.status === "pending"
                              ? "border-amber-500/25 bg-amber-500/10 text-amber-800 dark:text-amber-300"
                              : app.status === "approved"
                                ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
                                : "border-destructive/25 bg-destructive/10 text-destructive"
                          }`}
                        >
                          {app.status === "pending" && (
                            <Clock className="h-3 w-3" aria-hidden="true" />
                          )}
                          {app.status === "pending"
                            ? "Menunggu Review"
                            : app.status === "approved"
                              ? "Disetujui"
                              : "Ditolak"}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Pemohon:{" "}
                        <span className="font-semibold text-foreground">
                          {applicant?.full_name || "Pengguna"}
                        </span>{" "}
                        ({applicant?.email || app.applicant_id})
                      </p>
                    </div>

                    <span className="text-[11px] text-muted-foreground">
                      {new Date(app.created_at).toLocaleDateString("id-ID", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                  </div>

                  <div className="space-y-2 text-xs text-muted-foreground">
                    <p className="flex items-start gap-2">
                      <MapPin
                        className="h-3.5 w-3.5 shrink-0 text-signal mt-0.5"
                        aria-hidden="true"
                      />
                      <span className="text-foreground/90">{app.address}</span>
                    </p>
                    {app.phone && (
                      <p className="flex items-center gap-2">
                        <Phone className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                        <span className="text-foreground/90">{app.phone}</span>
                      </p>
                    )}
                    {app.maps_url && (
                      <p>
                        <a
                          href={app.maps_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline"
                        >
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          Buka Link Google Maps Pemohon
                        </a>
                      </p>
                    )}
                    {app.notes && (
                      <div className="rounded-xl bg-muted/40 p-3 text-foreground/90 border border-border">
                        <span className="font-bold">Catatan Pemohon:</span> {app.notes}
                      </div>
                    )}
                    {app.admin_note && (
                      <div className="rounded-xl bg-destructive/5 border border-destructive/20 p-3 text-foreground/90">
                        <span className="font-bold text-destructive">Catatan Admin:</span>{" "}
                        {app.admin_note}
                      </div>
                    )}
                  </div>
                </div>

                {/* Right: Decision Panel */}
                <div className="lg:col-span-5 flex flex-col justify-between rounded-xl bg-muted/35 p-4 border border-border space-y-3">
                  {app.status === "pending" ? (
                    <>
                      <div className="space-y-1.5">
                        <Label htmlFor={noteInputId} className="text-xs font-bold text-foreground">
                          Catatan Keputusan (wajib diisi jika menolak)
                        </Label>
                        <Textarea
                          id={noteInputId}
                          rows={3}
                          value={notes[app.id] ?? ""}
                          aria-invalid={Boolean(noteErrors[app.id])}
                          onChange={(e) => {
                            setNoteErrors((prev) => ({ ...prev, [app.id]: undefined }));
                            setNotes({ ...notes, [app.id]: e.target.value });
                          }}
                          placeholder="Tulis alasan penolakan agar pemohon dapat melengkapi datanya..."
                          className="text-xs resize-none bg-background"
                        />
                        <FieldError message={noteErrors[app.id]} className="mt-0" />
                      </div>

                      <div className="flex flex-col gap-2 pt-2 border-t border-border">
                        <Button
                          type="button"
                          size="sm"
                          variant="signal"
                          disabled={isBusy}
                          onClick={() => void handleApprove(app)}
                          className="min-h-11 gap-1.5 text-xs font-bold w-full"
                        >
                          {isBusy ? (
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                          ) : (
                            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          )}
                          Setujui & Aktifkan Bengkel
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive"
                          disabled={isBusy}
                          onClick={() => requestReject(app.id, app.workshop_name)}
                          className="min-h-11 sm:min-h-9 gap-1.5 text-xs font-bold w-full"
                        >
                          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          Tolak Pengajuan
                        </Button>
                      </div>
                    </>
                  ) : (
                    <div className="flex h-full items-center justify-center text-center py-4">
                      <p className="text-xs text-muted-foreground">
                        Pengajuan ini sudah berstatus{" "}
                        <strong className="text-foreground">
                          {app.status === "approved" ? "Disetujui" : "Ditolak"}
                        </strong>
                        .
                      </p>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          <AdminPagination
            safePage={paginated.safePage}
            totalPages={paginated.totalPages}
            startIndex={paginated.startIndex}
            endIndex={paginated.endIndex}
            totalItems={paginated.totalItems}
            itemLabel="pengajuan"
            onPageChange={setCurrentPage}
          />
        </div>
      )}

      <AlertDialog open={!!pendingReject} onOpenChange={(open) => !open && setPendingReject(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Tolak Pengajuan Bengkel?</AlertDialogTitle>
            <AlertDialogDescription>
              Pengajuan &quot;{pendingReject?.workshopName}&quot; akan ditandai ditolak dengan
              catatan: &quot;{pendingReject?.note}&quot;.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={!!actingId}>Batal</AlertDialogCancel>
            <AlertDialogAction
              disabled={!!actingId}
              onClick={(e) => {
                e.preventDefault();
                void confirmReject();
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90 font-bold"
            >
              {actingId ? "Memproses..." : "Ya, Tolak Pengajuan"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
