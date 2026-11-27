import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState, type ComponentType } from "react";
import { BarChart3, Building2, FileText, LayoutDashboard, Menu, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import {
  parseAdminSearch,
  type AdminArticlesSub,
  type AdminReportsSub,
  type AdminSearchParams,
  type AdminTab,
  type AdminWorkshopsSub,
} from "@/lib/admin-helpers";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { AdminLoadingState } from "@/components/admin/AdminLayoutPrimitives";
import { AdminOverview, type AdminStatsSummary } from "@/components/admin/AdminOverview";
import { ArticleManagement } from "@/components/admin/ArticleManagement";
import { WorkshopManagement } from "@/components/admin/WorkshopManagement";
import { UserAccessManagement } from "@/components/admin/UserAccessManagement";
import { ReportsAndSettings } from "@/components/admin/ReportsAndSettings";

export const Route = createFileRoute("/admin")({
  validateSearch: (search: Record<string, unknown>): AdminSearchParams => parseAdminSearch(search),
  head: () => ({
    meta: [
      { title: "Admin | PPBMR" },
      { name: "description", content: "Moderasi artikel dan pengelolaan anggota bengkel PPBMR." },
      { property: "og:title", content: "Admin | PPBMR" },
      { property: "og:description", content: "Panel admin PPBMR." },
    ],
  }),
  component: Admin,
});

interface NavItem {
  id: AdminTab;
  label: string;
  description: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  badge?: number;
}

interface NavGroup {
  group: string;
  items: NavItem[];
}

function Admin() {
  const { isAdmin, loading } = useAuth();
  const navigate = Route.useNavigate();
  const { tab = "overview", sub } = Route.useSearch();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const { data: stats } = useQuery({
    queryKey: ["admin-kpi-stats"],
    enabled: isAdmin,
    queryFn: async () => {
      const [{ count: pending }, { count: published }, { data: workshops }, { count: categories }] =
        await Promise.all([
          supabase
            .from("articles")
            .select("*", { count: "exact", head: true })
            .eq("status", "pending"),
          supabase
            .from("articles")
            .select("*", { count: "exact", head: true })
            .eq("status", "published"),
          supabase.from("workshops").select("id,owner_id,is_active"),
          supabase.from("article_categories").select("*", { count: "exact", head: true }),
        ]);

      const rows = workshops ?? [];
      const totalWorkshops = rows.length;
      const activeWorkshops = rows.filter((w) => w.is_active !== false).length;
      const unassignedWorkshops = rows.filter((w) => !w.owner_id).length;

      return {
        pending: pending ?? 0,
        published: published ?? 0,
        totalWorkshops,
        activeWorkshops,
        unassignedWorkshops,
        categories: categories ?? 0,
      };
    },
  });

  const { data: pendingApplicationsCount = 0 } = useQuery({
    queryKey: ["admin-workshop-applications-pending-count"],
    enabled: isAdmin,
    queryFn: async () => {
      const { count, error } = await supabase
        .from("workshop_applications")
        .select("*", { count: "exact", head: true })
        .eq("status", "pending");
      if (error) return 0;
      return count ?? 0;
    },
  });

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12">
        <AdminLoadingState label="Memeriksa sesi admin..." />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center space-y-3">
        <h1 className="text-2xl font-black text-primary">Akses Terbatas</h1>
        <p className="text-sm text-muted-foreground">
          Halaman ini khusus pengurus atau Admin PPBMR.
        </p>
        <Link
          to="/auth"
          className="inline-flex min-h-11 items-center rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground"
        >
          Masuk ke Akun Admin
        </Link>
      </div>
    );
  }

  const overviewStats: AdminStatsSummary = {
    pendingArticles: stats?.pending ?? 0,
    publishedArticles: stats?.published ?? 0,
    totalWorkshops: stats?.totalWorkshops ?? 0,
    activeWorkshops: stats?.activeWorkshops ?? 0,
    unassignedWorkshops: stats?.unassignedWorkshops ?? 0,
    pendingApplications: pendingApplicationsCount,
    categories: stats?.categories ?? 0,
  };

  const totalPendingInbox = overviewStats.pendingArticles + overviewStats.pendingApplications;

  const navGroups: NavGroup[] = [
    {
      group: "Beranda",
      items: [
        {
          id: "overview",
          label: "Ringkasan & Tugas",
          description: "Prioritas moderasi & statistik",
          icon: LayoutDashboard,
          badge: totalPendingInbox,
        },
      ],
    },
    {
      group: "Pengelolaan",
      items: [
        {
          id: "articles",
          label: "Artikel & Konten",
          description: "Review, arsip, & kategori",
          icon: FileText,
          badge: overviewStats.pendingArticles,
        },
        {
          id: "workshops",
          label: "Bengkel & Pemilik",
          description: "Direktori, pengajuan, & pemilik",
          icon: Building2,
          badge: overviewStats.pendingApplications,
        },
        {
          id: "users",
          label: "Pengguna & Akses",
          description: "Peran akun & hak admin",
          icon: Users,
        },
      ],
    },
    {
      group: "Sistem",
      items: [
        {
          id: "reports",
          label: "Laporan & Pengaturan",
          description: "Analitik, audit, & kontak WA",
          icon: BarChart3,
        },
      ],
    },
  ];

  const activeNavItem =
    navGroups.flatMap((g) => g.items).find((item) => item.id === tab) ?? navGroups[0]!.items[0]!;

  function handleNavigate(nextTab: AdminTab, nextSub?: string) {
    navigate({
      search: parseAdminSearch({ tab: nextTab, sub: nextSub }),
    });
    setMobileNavOpen(false);
  }

  const activeArticlesSub: AdminArticlesSub =
    sub === "all" || sub === "categories" ? sub : "review";
  const activeWorkshopsSub: AdminWorkshopsSub =
    sub === "applications" || sub === "owners" ? sub : "directory";
  const activeReportsSub: AdminReportsSub =
    sub === "audit" || sub === "settings" ? sub : "analytics";

  function renderNavList() {
    return (
      <div className="space-y-5">
        {navGroups.map((group) => (
          <div key={group.group} className="space-y-1.5">
            <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              {group.group}
            </p>
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "flex w-full min-h-11 items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isActive
                        ? "bg-primary text-primary-foreground shadow-2xs"
                        : "text-foreground hover:bg-muted",
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0",
                          isActive ? "text-primary-foreground" : "text-primary",
                        )}
                        aria-hidden={true}
                      />
                      <div className="min-w-0">
                        <span className="block text-xs font-bold leading-tight truncate">
                          {item.label}
                        </span>
                        <span
                          className={cn(
                            "block text-[10px] leading-tight truncate mt-0.5",
                            isActive ? "text-primary-foreground/80" : "text-muted-foreground",
                          )}
                        >
                          {item.description}
                        </span>
                      </div>
                    </div>

                    {item.badge != null && item.badge > 0 && (
                      <span
                        className={cn(
                          "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-extrabold leading-none",
                          isActive
                            ? "bg-primary-foreground/20 text-primary-foreground"
                            : "bg-amber-500/20 text-amber-800 dark:text-amber-300",
                        )}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:py-8">
      {/* Mobile Admin Header & Navigation Trigger */}
      <div className="mb-5 flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3.5 shadow-2xs lg:hidden">
        <div className="min-w-0">
          <p className="text-[11px] font-bold text-muted-foreground">Panel Admin PPBMR</p>
          <h1 className="truncate text-base font-black text-foreground">{activeNavItem.label}</h1>
        </div>

        <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
          <SheetTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11 gap-2 px-3.5 text-xs font-bold shrink-0"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
              <span>Menu Admin</span>
              {totalPendingInbox > 0 && (
                <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-black text-amber-800">
                  {totalPendingInbox}
                </span>
              )}
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-[85%] max-w-xs p-5 overflow-y-auto">
            <SheetHeader className="border-b border-border pb-4 mb-4 text-left">
              <SheetTitle className="text-lg font-black text-primary">
                Panel <span className="text-signal">Admin</span>
              </SheetTitle>
              <SheetDescription className="text-xs text-muted-foreground">
                Pilih area kerja pengelolaan PPBMR.
              </SheetDescription>
            </SheetHeader>
            <nav aria-label="Menu navigasi admin mobile">{renderNavList()}</nav>
          </SheetContent>
        </Sheet>
      </div>

      {/* Desktop Integrated Sidebar + Workspace */}
      <div className="flex flex-col lg:flex-row gap-6 lg:gap-8 items-start">
        <aside className="hidden lg:block w-64 shrink-0 sticky top-24">
          <div className="rounded-2xl border border-border bg-card p-4 shadow-2xs space-y-5">
            <div className="border-b border-border pb-3">
              <h1 className="text-xl font-black text-primary">
                Panel <span className="text-signal">Admin</span>
              </h1>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Pusat kendali operasional PPBMR
              </p>
            </div>
            <nav aria-label="Menu navigasi admin">{renderNavList()}</nav>
          </div>
        </aside>

        <section className="min-w-0 flex-1 w-full">
          {tab === "overview" && (
            <AdminOverview stats={overviewStats} onNavigate={handleNavigate} />
          )}

          {tab === "articles" && (
            <ArticleManagement
              activeSub={activeArticlesSub}
              onSubChange={(nextSub) => handleNavigate("articles", nextSub)}
              pendingCount={overviewStats.pendingArticles}
            />
          )}

          {tab === "workshops" && (
            <WorkshopManagement
              activeSub={activeWorkshopsSub}
              onSubChange={(nextSub) => handleNavigate("workshops", nextSub)}
              pendingApplicationsCount={overviewStats.pendingApplications}
              unassignedCount={overviewStats.unassignedWorkshops}
            />
          )}

          {tab === "users" && <UserAccessManagement />}

          {tab === "reports" && (
            <ReportsAndSettings
              activeSub={activeReportsSub}
              onSubChange={(nextSub) => handleNavigate("reports", nextSub)}
            />
          )}
        </section>
      </div>
    </div>
  );
}
