import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  BarChart3,
  BookOpen,
  Eye,
  History,
  MessageSquare,
  Navigation,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  ADMIN_PAGE_SIZE,
  formatAuditActionLabel,
  formatAuditStatusLabel,
  paginateItems,
} from "@/lib/admin-helpers";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminLoadingState,
  AdminPagination,
} from "@/components/admin/AdminLayoutPrimitives";

export function AuditAndAnalytics({
  section = "all",
}: {
  section?: "analytics" | "audit" | "all";
}) {
  const [actionFilter, setActionFilter] = useState<string>("all");
  const [auditPage, setAuditPage] = useState(1);

  const showAnalytics = section === "analytics" || section === "all";
  const showAudit = section === "audit" || section === "all";

  const {
    data: logs = [],
    isLoading: loadingLogs,
    isError: errorLogs,
    refetch: refetchLogs,
  } = useQuery({
    queryKey: ["admin-audit-logs"],
    enabled: showAudit,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("admin_audit_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(150);
      if (error) throw error;
      return data ?? [];
    },
  });

  const {
    data: events = [],
    isLoading: loadingEvents,
    isError: errorEvents,
    refetch: refetchEvents,
  } = useQuery({
    queryKey: ["admin-analytics-events"],
    enabled: showAnalytics,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("analytics_events")
        .select("event_type,workshop_id,article_id,created_at")
        .order("created_at", { ascending: false })
        .limit(2000);
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: profiles = [] } = useQuery({
    queryKey: ["admin-profiles"],
    queryFn: async () => (await supabase.from("profiles").select("id,email,full_name")).data ?? [],
  });

  const { data: workshops = [] } = useQuery({
    queryKey: ["admin-workshops"],
    queryFn: async () => (await supabase.from("workshops").select("id,name")).data ?? [],
  });

  useEffect(() => {
    setAuditPage(1);
  }, [actionFilter]);

  const profileMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of profiles) {
      map.set(p.id, p.email || p.full_name || p.id);
    }
    return map;
  }, [profiles]);

  const workshopMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const w of workshops) {
      map.set(w.id, w.name);
    }
    return map;
  }, [workshops]);

  const analyticsSummary = useMemo(() => {
    let workshopViews = 0;
    let whatsappClicks = 0;
    let directionsClicks = 0;
    let articleViews = 0;
    const perWorkshop = new Map<
      string,
      { views: number; wa: number; directions: number; total: number }
    >();

    for (const ev of events) {
      if (ev.event_type === "workshop_view") workshopViews++;
      else if (ev.event_type === "whatsapp_click") whatsappClicks++;
      else if (ev.event_type === "directions_click") directionsClicks++;
      else if (ev.event_type === "article_view") articleViews++;

      if (ev.workshop_id) {
        const cur = perWorkshop.get(ev.workshop_id) ?? {
          views: 0,
          wa: 0,
          directions: 0,
          total: 0,
        };
        if (ev.event_type === "workshop_view") cur.views++;
        if (ev.event_type === "whatsapp_click") cur.wa++;
        if (ev.event_type === "directions_click") cur.directions++;
        cur.total++;
        perWorkshop.set(ev.workshop_id, cur);
      }
    }

    const topWorkshops = Array.from(perWorkshop.entries())
      .map(([id, stats]) => ({
        id,
        name: workshopMap.get(id) ?? id,
        ...stats,
      }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);

    return { workshopViews, whatsappClicks, directionsClicks, articleViews, topWorkshops };
  }, [events, workshopMap]);

  const uniqueActions = useMemo(() => {
    return Array.from(new Set(logs.map((l) => l.action)));
  }, [logs]);

  const filteredLogs = useMemo(() => {
    if (actionFilter === "all") return logs;
    return logs.filter((l) => l.action === actionFilter);
  }, [logs, actionFilter]);

  const paginatedLogs = useMemo(
    () => paginateItems(filteredLogs, auditPage, ADMIN_PAGE_SIZE),
    [filteredLogs, auditPage],
  );

  return (
    <div className="space-y-8">
      {/* Section 1: Analitik Interaksi */}
      {showAnalytics && (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-primary" aria-hidden="true" />
            <div>
              <h3 className="font-black text-lg text-foreground">Analitik Interaksi Pengunjung</h3>
              <p className="text-xs text-muted-foreground">
                Rekap interaksi terbaru pada profil bengkel, tombol WhatsApp, petunjuk arah, dan
                artikel.
              </p>
            </div>
          </div>

          {loadingEvents && <AdminLoadingState label="Memuat data analitik interaksi..." />}

          {!loadingEvents && errorEvents && (
            <AdminErrorState
              message="Gagal memuat data analitik pengunjung."
              onRetry={() => void refetchEvents()}
            />
          )}

          {!loadingEvents && !errorEvents && (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="rounded-2xl border border-border bg-card p-4 shadow-2xs space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold text-muted-foreground">
                    <span>Kunjungan Profil</span>
                    <Eye className="h-4 w-4 text-primary" aria-hidden="true" />
                  </div>
                  <div className="text-2xl font-black text-foreground">
                    {analyticsSummary.workshopViews}
                  </div>
                </div>

                <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-4 shadow-2xs space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold text-emerald-800 dark:text-emerald-300">
                    <span>Klik WhatsApp</span>
                    <MessageSquare className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  </div>
                  <div className="text-2xl font-black text-foreground">
                    {analyticsSummary.whatsappClicks}
                  </div>
                </div>

                <div className="rounded-2xl border border-signal/20 bg-signal/5 p-4 shadow-2xs space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold text-signal">
                    <span>Klik Rute Maps</span>
                    <Navigation className="h-4 w-4 text-signal" aria-hidden="true" />
                  </div>
                  <div className="text-2xl font-black text-foreground">
                    {analyticsSummary.directionsClicks}
                  </div>
                </div>

                <div className="rounded-2xl border border-border bg-card p-4 shadow-2xs space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold text-muted-foreground">
                    <span>Pembaca Artikel</span>
                    <BookOpen className="h-4 w-4 text-primary" aria-hidden="true" />
                  </div>
                  <div className="text-2xl font-black text-foreground">
                    {analyticsSummary.articleViews}
                  </div>
                </div>
              </div>

              {analyticsSummary.topWorkshops.length > 0 ? (
                <div className="rounded-2xl border border-border bg-card p-5 shadow-2xs space-y-3">
                  <h4 className="text-sm font-black text-foreground flex items-center gap-1.5">
                    <Activity className="h-4 w-4 text-signal" aria-hidden="true" />5 Bengkel dengan
                    Interaksi Terbanyak
                  </h4>

                  <div className="hidden sm:block overflow-hidden rounded-xl border border-border">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-muted/40 hover:bg-muted/40">
                          <TableHead className="text-xs font-bold text-foreground">
                            Bengkel
                          </TableHead>
                          <TableHead className="text-right text-xs font-bold text-foreground">
                            Profil
                          </TableHead>
                          <TableHead className="text-right text-xs font-bold text-foreground">
                            WhatsApp
                          </TableHead>
                          <TableHead className="text-right text-xs font-bold text-foreground">
                            Rute Maps
                          </TableHead>
                          <TableHead className="text-right text-xs font-bold text-foreground">
                            Total
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {analyticsSummary.topWorkshops.map((row) => (
                          <TableRow key={row.id}>
                            <TableCell className="text-xs font-bold text-foreground">
                              {row.name}
                            </TableCell>
                            <TableCell className="text-right text-xs text-muted-foreground">
                              {row.views}
                            </TableCell>
                            <TableCell className="text-right text-xs text-muted-foreground">
                              {row.wa}
                            </TableCell>
                            <TableCell className="text-right text-xs text-muted-foreground">
                              {row.directions}
                            </TableCell>
                            <TableCell className="text-right text-xs font-extrabold text-primary">
                              {row.total}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>

                  <div className="divide-y divide-border sm:hidden">
                    {analyticsSummary.topWorkshops.map((row) => (
                      <div key={row.id} className="py-2.5 space-y-1 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-foreground">{row.name}</span>
                          <span className="rounded-full bg-primary/10 px-2 py-0.5 font-bold text-primary">
                            Total: {row.total}
                          </span>
                        </div>
                        <p className="text-muted-foreground">
                          Profil: {row.views} · WA: {row.wa} · Rute: {row.directions}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <AdminEmptyState
                  icon={<BarChart3 className="h-5 w-5" aria-hidden="true" />}
                  title="Belum ada data interaksi pengunjung"
                  description="Statistik akan mulai terisi otomatis saat pengunjung membuka profil bengkel, menekan tombol WhatsApp, atau membaca artikel."
                />
              )}
            </>
          )}
        </section>
      )}

      {/* Section 2: Riwayat Aktivitas Admin */}
      {showAudit && (
        <section className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <History className="h-5 w-5 text-primary" aria-hidden="true" />
              <div>
                <h3 className="font-black text-lg text-foreground">Riwayat Aktivitas Admin</h3>
                <p className="text-xs text-muted-foreground">
                  Jejak audit otomatis untuk moderasi artikel, perubahan pemilik/status bengkel, dan
                  hak akses admin.
                </p>
              </div>
            </div>

            <select
              aria-label="Filter jenis aktivitas audit"
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="flex h-11 sm:h-9 w-full sm:w-60 rounded-md border border-input bg-background px-3 py-1 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="all">Semua Aktivitas</option>
              {uniqueActions.map((act) => (
                <option key={act} value={act}>
                  {formatAuditActionLabel(act)}
                </option>
              ))}
            </select>
          </div>

          {loadingLogs && <AdminLoadingState label="Memuat riwayat aktivitas..." />}

          {!loadingLogs && errorLogs && (
            <AdminErrorState
              message="Gagal memuat riwayat aktivitas admin."
              onRetry={() => void refetchLogs()}
            />
          )}

          {!loadingLogs && !errorLogs && filteredLogs.length === 0 && (
            <AdminEmptyState
              icon={<History className="h-5 w-5" aria-hidden="true" />}
              title="Belum ada catatan aktivitas"
              description={
                actionFilter !== "all"
                  ? "Tidak ada aktivitas pada filter jenis tindakan yang dipilih."
                  : "Setiap tindakan moderasi, penugasan pemilik, dan perubahan hak akses akan tercatat di sini."
              }
              action={
                actionFilter !== "all" ? (
                  <ButtonResetFilter onReset={() => setActionFilter("all")} />
                ) : undefined
              }
            />
          )}

          {!loadingLogs && !errorLogs && paginatedLogs.items.length > 0 && (
            <div className="space-y-3">
              <div className="grid gap-2.5">
                {paginatedLogs.items.map((log) => {
                  const actorLabel = log.actor_id
                    ? (profileMap.get(log.actor_id) ?? log.actor_id)
                    : "Sistem";
                  const detailsObj =
                    log.details && typeof log.details === "object" && !Array.isArray(log.details)
                      ? (log.details as Record<string, unknown>)
                      : {};
                  const subject =
                    (typeof detailsObj["title"] === "string" && detailsObj["title"]) ||
                    (typeof detailsObj["name"] === "string" && detailsObj["name"]) ||
                    (typeof detailsObj["workshop_name"] === "string" &&
                      detailsObj["workshop_name"]) ||
                    log.target_id;
                  const fromStatus =
                    typeof detailsObj["from_status"] === "string"
                      ? formatAuditStatusLabel(detailsObj["from_status"])
                      : null;
                  const toStatus =
                    typeof detailsObj["to_status"] === "string"
                      ? formatAuditStatusLabel(detailsObj["to_status"])
                      : null;

                  return (
                    <div
                      key={log.id}
                      className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4 shadow-2xs sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-primary/10 px-2 py-0.5 text-[11px] font-bold text-primary">
                            {formatAuditActionLabel(log.action)}
                          </span>
                          <span className="font-bold text-xs text-foreground truncate">
                            {subject}
                          </span>
                        </div>
                        <p className="text-[11px] text-muted-foreground">
                          Oleh: <span className="font-mono text-foreground/90">{actorLabel}</span>
                          {fromStatus && toStatus && (
                            <span>
                              {" "}
                              · {fromStatus} ke {toStatus}
                            </span>
                          )}
                        </p>
                      </div>

                      <span className="text-[11px] text-muted-foreground shrink-0">
                        {new Date(log.created_at).toLocaleDateString("id-ID", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                  );
                })}
              </div>

              <AdminPagination
                safePage={paginatedLogs.safePage}
                totalPages={paginatedLogs.totalPages}
                startIndex={paginatedLogs.startIndex}
                endIndex={paginatedLogs.endIndex}
                totalItems={paginatedLogs.totalItems}
                itemLabel="aktivitas"
                onPageChange={setAuditPage}
              />
            </div>
          )}
        </section>
      )}
    </div>
  );
}

function ButtonResetFilter({ onReset }: { onReset: () => void }) {
  return (
    <button
      type="button"
      onClick={onReset}
      className="inline-flex min-h-11 sm:min-h-9 items-center rounded-md border border-input bg-background px-3 text-xs font-bold hover:bg-accent"
    >
      Tampilkan Semua Aktivitas
    </button>
  );
}
