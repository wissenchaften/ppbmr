import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  AlertCircle,
  BookOpen,
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  KeyRound,
  LayoutDashboard,
  MapPin,
  Megaphone,
  Phone,
  RotateCcw,
  Wrench,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useAuth } from "@/lib/auth";
import { getAccountRole, getUserAuthProviders } from "@/lib/auth-helpers";
import { parseMapsLink } from "@/lib/maps";
import { useServerFn } from "@tanstack/react-start";
import { autofillFromMaps, resolveMapsLink } from "@/lib/autofill.functions";
import {
  AutofillInputSchema,
  executeResolveMaps,
  normalizeAutofillWebsiteInput,
} from "@/lib/schemas/autofill";
import { clearFieldErrorKey, extractErrorMessage, parseWithSchema } from "@/lib/schemas/common";
import { DashboardSearchSchema } from "@/lib/schemas/routes";
import { OptionalGoogleMapsUrlSchema, WorkshopProfileUpdateSchema } from "@/lib/schemas/workshop";
import { Button } from "@/components/ui/button";
import { WorkshopLogo } from "@/components/WorkshopLogo";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  PROFILE_SECTIONS,
  getProfileCompletion,
  isWorkshopFormDirty,
  workshopToFormState,
  type DashboardSection,
  type ProfileSection,
  type WorkshopFormState,
} from "@/components/dashboard/constants";
import { DashboardOverview } from "@/components/dashboard/DashboardOverview";
import { ProfileSections } from "@/components/dashboard/ProfileSections";
import { ArticleSection } from "@/components/dashboard/ArticleSection";
import { AccountPasswordSection } from "@/components/dashboard/AccountPasswordSection";
import { WorkshopApplicationPanel } from "@/components/dashboard/WorkshopApplicationPanel";

export const Route = createFileRoute("/dashboard")({
  validateSearch: DashboardSearchSchema,
  head: () => ({
    meta: [
      { title: "Bengkel Saya | PPBMR" },
      {
        name: "description",
        content: "Kelola profil bengkel, promo, cerita layanan, dan artikel untuk ditinjau admin.",
      },
      { property: "og:title", content: "Bengkel Saya | PPBMR" },
      { property: "og:description", content: "Panel pengelola anggota bengkel PPBMR." },
    ],
  }),
  component: Dashboard,
});

type PendingNavAction =
  | { type: "section"; section: DashboardSection; sub?: "list" | "write" }
  | { type: "workshop"; workshopId: string }
  | { type: "edit-article"; article: Tables<"articles"> };

function isProfileSection(sec: DashboardSection): sec is ProfileSection {
  return (PROFILE_SECTIONS as readonly string[]).includes(sec);
}

function Dashboard() {
  const { session, loading: authLoading, isAdmin } = useAuth();
  const navigate = Route.useNavigate();
  const { section = "overview", sub = "list" } = Route.useSearch();
  const uid = session?.user.id;
  const qc = useQueryClient();

  const {
    data: mine = [],
    isLoading: mineLoading,
    isError: mineError,
    refetch: refetchMine,
  } = useQuery({
    queryKey: ["my-workshops", uid],
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase.from("workshops").select("*").eq("owner_id", uid!);
      if (error) throw error;
      return data ?? [];
    },
  });

  const [activeId, setActiveId] = useState<string>();
  const active = mine.find((w) => w.id === activeId) ?? mine[0];

  const { data: myArticles = [], isLoading: articlesLoading } = useQuery({
    queryKey: ["my-articles", active?.id],
    enabled: !!active?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("articles")
        .select("*")
        .eq("workshop_id", active!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const [form, setForm] = useState<WorkshopFormState>(() =>
    active
      ? workshopToFormState(active)
      : {
          name: "",
          address: "",
          area: "Kota Malang",
          services: [],
          maps_url: "",
          logo_url: "",
          organization_profile: "",
          description: "",
          benefits: [],
          phone: "",
          hours: "",
          website: "",
          instagram: "",
          facebook: "",
          youtube: "",
          tiktok: "",
          whatsapp: "",
          profile_article: "",
          promo_title: "",
          promo_text: "",
        },
  );
  const [isPromoActive, setIsPromoActive] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [resolvedUrl, setResolvedUrl] = useState("");
  const [detectedBusinessName, setDetectedBusinessName] = useState<string | null>(null);
  const [resolvingMaps, setResolvingMaps] = useState(false);
  const [fillingAi, setFillingAi] = useState(false);
  const [profileFieldErrors, setProfileFieldErrors] = useState<Record<string, string | undefined>>(
    {},
  );

  const [isArticleDirty, setIsArticleDirty] = useState(false);
  const [externalEditArticle, setExternalEditArticle] = useState<Tables<"articles"> | null>(null);
  const [pendingNav, setPendingNav] = useState<PendingNavAction | null>(null);
  const mobileNavItemRefs = useRef<Partial<Record<DashboardSection, HTMLButtonElement | null>>>({});

  useEffect(() => {
    const activeBtn = mobileNavItemRefs.current[section];
    if (activeBtn && typeof activeBtn.scrollIntoView === "function") {
      activeBtn.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
    }
  }, [section]);

  const runAutofill = useServerFn(autofillFromMaps);
  const runResolveMaps = useServerFn(resolveMapsLink);

  useEffect(() => {
    if (!active) return;
    setForm(workshopToFormState(active));
    setIsPromoActive(Boolean(active.promo_title || active.promo_text));
    setResolvedUrl("");
    setDetectedBusinessName(null);
  }, [active]);

  const parsedPoint = useMemo(() => {
    if (!active) return null;
    if (form.maps_url.trim()) {
      const pt = parseMapsLink(form.maps_url);
      if (pt) return pt;
    }
    if (resolvedUrl) {
      const pt = parseMapsLink(resolvedUrl);
      if (pt) return pt;
    }
    if (active.lat != null && active.lng != null && !form.maps_url.trim()) {
      return { lat: active.lat, lng: active.lng };
    }
    if (
      active.lat != null &&
      active.lng != null &&
      form.maps_url.trim() === (active.maps_url ?? "").trim()
    ) {
      return { lat: active.lat, lng: active.lng };
    }
    return null;
  }, [active, form.maps_url, resolvedUrl]);

  const isProfileDirty = useMemo(() => {
    if (!active) return false;
    return isWorkshopFormDirty(form, isPromoActive, active);
  }, [form, isPromoActive, active]);

  const hasUnsavedChanges = isProfileDirty || isArticleDirty;

  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasUnsavedChanges]);

  const completion = useMemo(
    () => getProfileCompletion(form, Boolean(parsedPoint)),
    [form, parsedPoint],
  );

  const handleResolveMaps = useCallback(
    async (urlOverride?: string) => {
      const target = (urlOverride ?? form.maps_url).trim();
      if (!target) return;
      setResolvingMaps(true);
      const result = await executeResolveMaps(
        target,
        (input) => runResolveMaps(input),
        "Gagal memeriksa link Google Maps.",
      );
      setResolvingMaps(false);

      if (!result.ok) {
        setProfileFieldErrors((prev) => ({
          ...prev,
          mapsUrl: result.fieldErrors["mapsUrl"] ?? result.message,
          maps_url: result.fieldErrors["mapsUrl"] ?? result.message,
        }));
        toast.error(result.message);
        return;
      }

      setProfileFieldErrors((prev) => ({ ...prev, mapsUrl: undefined, maps_url: undefined }));
      const res = result.data;
      if (res.resolvedUrl) setResolvedUrl(res.resolvedUrl);
      if (res.placeName) {
        setDetectedBusinessName(res.placeName);
        setForm((prev) => ({
          ...prev,
          name: prev.name.trim() ? prev.name : (res.placeName ?? prev.name),
        }));
      }
      if (res.lat != null && res.lng != null) {
        toast.success(
          res.placeName
            ? `Titik "${res.placeName}" terdeteksi!`
            : "Titik koordinat berhasil dideteksi!",
        );
      } else {
        toast.info("Link diperiksa, namun koordinat belum ditemukan.");
      }
    },
    [form.maps_url, runResolveMaps],
  );

  const handleAutofill = useCallback(
    async (mode: "empty-only" | "overwrite") => {
      const validation = parseWithSchema(AutofillInputSchema, {
        mapsUrl: form.maps_url,
        website: normalizeAutofillWebsiteInput(form.website),
      });
      if (!validation.ok) {
        setProfileFieldErrors((prev) => ({
          ...prev,
          mapsUrl: validation.fieldErrors["mapsUrl"],
          maps_url: validation.fieldErrors["mapsUrl"],
          website: validation.fieldErrors["website"],
        }));
        toast.error(validation.message);
        return;
      }

      setProfileFieldErrors({});
      setFillingAi(true);
      try {
        const result = await runAutofill({ data: validation.data });
        setResolvedUrl(result.resolvedUrl ?? "");

        setForm((prev) => {
          const pickText = (incoming: string | undefined, current: string) => {
            const val = incoming?.trim() ?? "";
            if (!val) return current;
            if (mode === "empty-only" && current.trim()) return current;
            return val;
          };
          const pickList = (incoming: string[] | undefined, current: string[]) => {
            const val = incoming ?? [];
            if (val.length === 0) return current;
            if (mode === "empty-only" && current.length > 0) return current;
            return val;
          };

          return {
            ...prev,
            name: pickText(result.name, prev.name),
            address: pickText(result.address, prev.address),
            phone: pickText(result.phone, prev.phone),
            hours: pickText(result.hours, prev.hours),
            services: pickList(result.services, prev.services),
            benefits: pickList(result.benefits, prev.benefits),
            organization_profile: pickText(result.organization_profile, prev.organization_profile),
            description: pickText(result.description, prev.description),
            profile_article: pickText(result.profile_article, prev.profile_article),
            promo_title: pickText(result.promo_title, prev.promo_title),
            promo_text: pickText(result.promo_text, prev.promo_text),
            website: pickText(result.website, prev.website),
            instagram: pickText(result.instagram, prev.instagram),
            facebook: pickText(result.facebook, prev.facebook),
            youtube: pickText(result.youtube, prev.youtube),
            tiktok: pickText(result.tiktok, prev.tiktok),
            whatsapp: pickText(result.whatsapp, prev.whatsapp),
          };
        });

        if (result.promo_title?.trim() || result.promo_text?.trim()) {
          setIsPromoActive(true);
        }
        toast.success(
          result.website?.trim()
            ? "Data berhasil diambil dari Google Maps & website bengkel."
            : "Data berhasil diambil dari Google Maps.",
        );
      } catch (e) {
        toast.error(extractErrorMessage(e, "Gagal mengambil data otomatis."));
      } finally {
        setFillingAi(false);
      }
    },
    [form.maps_url, form.website, runAutofill],
  );

  const resetProfileForm = useCallback(() => {
    if (!active) return;
    setForm(workshopToFormState(active));
    setIsPromoActive(Boolean(active.promo_title || active.promo_text));
    setResolvedUrl("");
    setDetectedBusinessName(null);
    setProfileFieldErrors({});
    toast.info("Perubahan dikembalikan ke data tersimpan terakhir.");
  }, [active]);

  const saveProfile = useCallback(async (): Promise<boolean> => {
    if (!active) return false;
    setIsSaving(true);
    let lat = active.lat;
    let lng = active.lng;

    if (form.maps_url.trim()) {
      const mapsPrecheck = parseWithSchema(OptionalGoogleMapsUrlSchema, form.maps_url);
      if (!mapsPrecheck.ok) {
        setProfileFieldErrors((prev) => ({
          ...prev,
          maps_url: mapsPrecheck.message,
          mapsUrl: mapsPrecheck.message,
        }));
        toast.error(mapsPrecheck.message);
        setIsSaving(false);
        return false;
      }

      let point = parseMapsLink(form.maps_url) ?? (resolvedUrl ? parseMapsLink(resolvedUrl) : null);
      if (!point && form.maps_url.trim() !== (active.maps_url ?? "").trim()) {
        try {
          const res = await runResolveMaps({ data: { mapsUrl: form.maps_url.trim() } });
          if (res.lat != null && res.lng != null) {
            point = { lat: res.lat, lng: res.lng };
            if (res.resolvedUrl) setResolvedUrl(res.resolvedUrl);
            if (res.placeName) setDetectedBusinessName(res.placeName);
          }
        } catch {
          /* abaikan kegagalan jaringan saat resolve */
        }
      }

      if (point) {
        lat = point.lat;
        lng = point.lng;
      } else if (lat == null || lng == null) {
        const msg =
          "Link peta belum memiliki titik koordinat. Tempel link Google Maps yang valid atau klik Cek Titik Lokasi.";
        setProfileFieldErrors((prev) => ({ ...prev, maps_url: msg, mapsUrl: msg }));
        toast.error(msg);
        setIsSaving(false);
        return false;
      }
    }

    const validation = parseWithSchema(WorkshopProfileUpdateSchema, {
      ...form,
      lat,
      lng,
      isPromoActive,
    });
    if (!validation.ok) {
      setProfileFieldErrors({
        ...validation.fieldErrors,
        mapsUrl: validation.fieldErrors["maps_url"],
      });
      toast.error(validation.message);
      setIsSaving(false);
      return false;
    }

    setProfileFieldErrors({});
    const { error } = await supabase.from("workshops").update(validation.data).eq("id", active.id);

    setIsSaving(false);
    if (error) {
      toast.error(error.message);
      return false;
    }

    toast.success("Profil bengkel berhasil disimpan!");
    await qc.invalidateQueries({ queryKey: ["my-workshops", uid] });
    await qc.invalidateQueries({ queryKey: ["workshop", active.slug] });
    return true;
  }, [active, form, isPromoActive, qc, resolvedUrl, runResolveMaps, uid]);

  const applyPendingAction = useCallback(
    (action: PendingNavAction) => {
      if (action.type === "section") {
        navigate({
          search: () => ({
            section: action.section,
            tab: action.section === "articles" ? "articles" : undefined,
            sub: action.section === "articles" ? (action.sub ?? "list") : undefined,
          }),
          replace: true,
        });
      } else if (action.type === "workshop") {
        setActiveId(action.workshopId);
      } else if (action.type === "edit-article") {
        setExternalEditArticle(action.article);
        navigate({
          search: () => ({
            section: "articles",
            tab: "articles",
            sub: "write",
          }),
          replace: true,
        });
      }
    },
    [navigate],
  );

  const requestAction = useCallback(
    (action: PendingNavAction) => {
      if (action.type === "section" && action.section === section) {
        if (action.section === "articles" && action.sub && action.sub !== sub) {
          /* allow switching sub inside articles cleanly */
        } else {
          return;
        }
      }
      if (action.type === "workshop" && action.workshopId === active?.id) return;

      if (hasUnsavedChanges) {
        setPendingNav(action);
        return;
      }
      applyPendingAction(action);
    },
    [active?.id, applyPendingAction, hasUnsavedChanges, section, sub],
  );

  const handleSubChange = useCallback(
    (nextSub: "list" | "write") => {
      navigate({
        search: (prev) => ({
          ...prev,
          section: "articles",
          tab: "articles",
          sub: nextSub,
        }),
        replace: true,
      });
    },
    [navigate],
  );

  if (authLoading || (uid && mineLoading)) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-20 text-center">
        <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        <p className="text-sm text-muted-foreground">Memuat panel bengkel Anda…</p>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-black text-primary">Akses Terbatas</h1>
        <p className="text-sm text-muted-foreground">
          Silakan masuk terlebih dahulu untuk mengelola bengkel Anda.
        </p>
        <Button asChild variant="signal" className="min-h-11 font-bold px-6">
          <Link to="/auth">Masuk Sekarang</Link>
        </Button>
      </div>
    );
  }

  if (mineError) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-destructive/40 bg-destructive/5 p-6 space-y-3">
          <AlertCircle className="mx-auto h-10 w-10 text-destructive" />
          <h1 className="text-xl font-black text-foreground">Gagal Memuat Data Bengkel</h1>
          <p className="text-sm text-muted-foreground">
            Terjadi gangguan saat mengambil data bengkel Anda. Silakan muat ulang halaman.
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => void refetchMine()}
            className="min-h-11 font-bold"
          >
            Muat Ulang Data
          </Button>
        </div>
      </div>
    );
  }

  const accountRole = getAccountRole(isAdmin, mine.length > 0);
  const authProviders = getUserAuthProviders(session.user);

  if (mine.length === 0) {
    if (section === "account") {
      return (
        <div className="mx-auto max-w-3xl space-y-5 px-3 py-6 sm:px-4 sm:py-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-xl sm:text-2xl font-black text-foreground">Akun & Keamanan</h1>
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                navigate({
                  search: () => ({ section: "overview" }),
                  replace: true,
                })
              }
              className="min-h-11 text-xs font-bold"
            >
              Kembali ke Pengajuan Bengkel
            </Button>
          </div>
          <AccountPasswordSection
            userEmail={session.user.email ?? ""}
            roleLabel={accountRole.label}
            roleKey={accountRole.key}
            authProviders={authProviders}
          />
        </div>
      );
    }
    return <WorkshopApplicationPanel uid={uid!} userEmail={session.user.email ?? ""} />;
  }

  const rejectedCount = myArticles.filter((a) => a.status === "rejected").length;
  const navItems: {
    id: DashboardSection;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number | undefined;
    badgeTone?: "warning" | "neutral" | undefined;
  }[] = [
    {
      id: "overview",
      label: "Ringkasan",
      icon: LayoutDashboard,
      badge: rejectedCount > 0 ? rejectedCount : undefined,
      badgeTone: "warning",
    },
    {
      id: "identity",
      label: "Identitas & Lokasi",
      icon: Building2,
    },
    {
      id: "services",
      label: "Layanan & Kontak",
      icon: Wrench,
    },
    {
      id: "promo",
      label: "Promo Bengkel",
      icon: Megaphone,
    },
    {
      id: "story",
      label: "Cerita & Profil",
      icon: BookOpen,
    },
    {
      id: "articles",
      label: "Artikel Saya",
      icon: FileText,
      badge: myArticles.length > 0 ? myArticles.length : undefined,
      badgeTone: "neutral",
    },
    {
      id: "account",
      label: "Akun & Keamanan",
      icon: KeyRound,
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-4 sm:space-y-6 px-3 py-4 sm:px-4 sm:py-6 md:py-8">
      {/* Header Panel Bengkel */}
      {active && (
        <header className="rounded-2xl border border-border bg-card p-3.5 sm:p-6">
          <div className="flex flex-col gap-3.5 sm:gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-3 sm:items-center sm:gap-3.5 min-w-0">
              <WorkshopLogo
                name={active.name}
                url={active.logo_url}
                className="h-12 w-12 sm:h-16 sm:w-16 rounded-xl sm:rounded-2xl shrink-0 text-base sm:text-lg"
              />
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-col items-start gap-1 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2">
                  <span className="inline-flex rounded-lg bg-primary/10 px-2 py-0.5 text-[11px] font-bold text-primary sm:order-2">
                    Anggota PPBMR
                  </span>
                  <h1 className="text-lg font-black leading-snug tracking-tight sm:text-2xl text-foreground break-words sm:order-1">
                    {active.name}
                  </h1>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1 min-w-0">
                    <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="break-words">{active.area}</span>
                  </span>
                  {active.hours && (
                    <span className="inline-flex items-center gap-1 min-w-0">
                      <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="break-words">{active.hours}</span>
                    </span>
                  )}
                  {active.phone && (
                    <span className="inline-flex items-center gap-1 min-w-0">
                      <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="break-all">{active.phone}</span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2.5">
              {mine.length > 1 && (
                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-2 min-w-0 w-full sm:w-auto">
                  <label
                    htmlFor="workshop-switcher"
                    className="text-xs font-bold text-muted-foreground shrink-0"
                  >
                    Bengkel:
                  </label>
                  <select
                    id="workshop-switcher"
                    aria-label="Pilih Bengkel Aktif"
                    value={active.id}
                    onChange={(e) =>
                      requestAction({ type: "workshop", workshopId: e.target.value })
                    }
                    className="min-h-11 w-full sm:w-auto min-w-0 max-w-full rounded-xl border border-input bg-background px-3 py-2 text-base md:text-xs font-bold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {mine.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <Button
                asChild
                variant="outline"
                className="w-full sm:w-auto min-h-11 sm:min-h-10 gap-1.5 font-bold text-xs px-4"
              >
                <Link to="/bengkel/$slug" params={{ slug: active.slug }}>
                  Lihat Halaman Publik <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
          </div>
        </header>
      )}

      {/* Mobile & Tablet Horizontal Navigation */}
      <nav
        aria-label="Menu Panel Bengkel"
        className="lg:hidden -mx-3 px-3 sm:-mx-4 sm:px-4 overflow-x-auto pb-1 snap-x snap-proximity scroll-px-3 sm:scroll-px-4"
      >
        <div className="flex w-max items-center gap-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = section === item.id;
            return (
              <button
                key={item.id}
                ref={(el) => {
                  mobileNavItemRefs.current[item.id] = el;
                }}
                type="button"
                aria-current={isActive ? "page" : undefined}
                onClick={() => requestAction({ type: "section", section: item.id })}
                className={`snap-start inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                  isActive
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-foreground hover:bg-muted"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
                {item.badge != null && (
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-black ${
                      isActive
                        ? "bg-primary-foreground/20 text-primary-foreground"
                        : item.badgeTone === "warning"
                          ? "bg-destructive/15 text-destructive"
                          : "bg-muted text-foreground"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Main Workspace: Desktop Sidebar + Content */}
      <div className="grid gap-6 lg:grid-cols-[240px_1fr] lg:items-start">
        <aside className="hidden lg:block sticky top-20">
          <nav
            aria-label="Navigasi Bagian Panel Bengkel"
            className="rounded-2xl border border-border bg-card p-2 space-y-1"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => requestAction({ type: "section", section: item.id })}
                  className={`flex w-full min-h-11 items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-bold transition-colors ${
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : "text-foreground hover:bg-muted"
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge != null && (
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-black shrink-0 ${
                        isActive
                          ? "bg-primary-foreground/20 text-primary-foreground"
                          : item.badgeTone === "warning"
                            ? "bg-destructive/15 text-destructive"
                            : "bg-muted text-foreground"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        <main className="min-w-0 space-y-6 pb-8">
          {active && section === "overview" && (
            <DashboardOverview
              workshop={active}
              completion={completion}
              articles={myArticles}
              articlesLoading={articlesLoading}
              onNavigateSection={(sec) => requestAction({ type: "section", section: sec })}
              onEditRejectedArticle={(art) => requestAction({ type: "edit-article", article: art })}
              onWriteNewArticle={() =>
                requestAction({ type: "section", section: "articles", sub: "write" })
              }
            />
          )}

          {active && isProfileSection(section) && (
            <>
              <ProfileSections
                section={section}
                workshop={active}
                userId={uid!}
                form={form}
                onChangeForm={setForm}
                isPromoActive={isPromoActive}
                onChangePromoActive={(next) => {
                  setIsPromoActive(next);
                  setProfileFieldErrors((prev) => ({
                    ...prev,
                    promo_title: undefined,
                    promo_text: undefined,
                  }));
                }}
                isSaving={isSaving}
                parsedPoint={parsedPoint}
                resolvedUrl={resolvedUrl}
                detectedBusinessName={detectedBusinessName}
                resolvingMaps={resolvingMaps}
                fillingAi={fillingAi}
                fieldErrors={profileFieldErrors}
                onClearFieldError={(field) =>
                  setProfileFieldErrors((prev) => {
                    const cleared = clearFieldErrorKey(prev, field);
                    if (field === "maps_url") cleared["mapsUrl"] = undefined;
                    if (field === "mapsUrl") cleared["maps_url"] = undefined;
                    return cleared;
                  })
                }
                onResolveMaps={handleResolveMaps}
                onAutofill={handleAutofill}
              />

              {/* Bilah Status Simpan yang Jujur */}
              <div
                className={`sticky bottom-[max(0.5rem,env(safe-area-inset-bottom))] sm:bottom-4 z-20 flex rounded-2xl border p-3 sm:p-3.5 shadow-card ${
                  isProfileDirty
                    ? "flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between border-signal/50 bg-card"
                    : "flex-row items-center justify-between gap-2 border-border bg-card"
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-bold min-w-0">
                  {isSaving ? (
                    <>
                      <span className="h-2.5 w-2.5 rounded-full bg-primary shrink-0" />
                      <span className="text-foreground">Menyimpan perubahan ke server…</span>
                    </>
                  ) : isProfileDirty ? (
                    <>
                      <AlertCircle className="h-4 w-4 text-signal shrink-0" />
                      <span className="text-foreground">Ada perubahan belum disimpan</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                      <span className="text-muted-foreground truncate">Semua tersimpan</span>
                    </>
                  )}
                </div>

                <div
                  className={`flex items-center gap-2 ${
                    isProfileDirty ? "w-full sm:w-auto" : "shrink-0"
                  }`}
                >
                  {isProfileDirty && (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={isSaving}
                      onClick={resetProfileForm}
                      className="flex-1 sm:flex-initial min-h-11 sm:min-h-10 gap-1.5 text-xs font-bold px-3 sm:px-3.5"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Batalkan
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="signal"
                    disabled={isSaving || !isProfileDirty}
                    onClick={() => void saveProfile()}
                    className={`${
                      isProfileDirty ? "flex-1 sm:flex-initial" : ""
                    } min-h-11 sm:min-h-10 gap-1.5 text-xs font-bold px-3.5 sm:px-5`}
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>{isSaving ? "Menyimpan…" : "Simpan"}</span>
                    <span className="hidden sm:inline">{isSaving ? "" : "Perubahan"}</span>
                  </Button>
                </div>
              </div>
            </>
          )}

          {active && section === "articles" && (
            <ArticleSection
              workshop={active}
              uid={uid!}
              sub={sub}
              onSubChange={handleSubChange}
              externalEditArticle={externalEditArticle}
              onClearExternalEdit={() => setExternalEditArticle(null)}
              onDirtyChange={setIsArticleDirty}
            />
          )}

          {section === "account" && (
            <AccountPasswordSection
              userEmail={session.user.email ?? ""}
              roleLabel={accountRole.label}
              roleKey={accountRole.key}
              authProviders={authProviders}
            />
          )}
        </main>
      </div>

      {/* Dialog Konfirmasi Pindah Bagian Saat Belum Disimpan */}
      <AlertDialog
        open={pendingNav !== null}
        onOpenChange={(open) => {
          if (!open) setPendingNav(null);
        }}
      >
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base font-black text-foreground">
              Perubahan Belum Disimpan
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-muted-foreground leading-relaxed">
              {isProfileDirty
                ? "Anda memiliki perubahan profil bengkel yang belum disimpan. Simpan terlebih dahulu atau abaikan sebelum berpindah?"
                : "Anda sedang menulis artikel yang belum disimpan. Abaikan perubahan tulisan sebelum berpindah?"}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2 pt-2">
            <AlertDialogCancel className="text-xs min-h-11 sm:min-h-10">
              Tetap di Sini
            </AlertDialogCancel>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                const action = pendingNav;
                setPendingNav(null);
                if (isProfileDirty) resetProfileForm();
                setIsArticleDirty(false);
                if (action) applyPendingAction(action);
              }}
              className="text-xs font-bold min-h-11 sm:min-h-10"
            >
              Abaikan Perubahan
            </Button>
            {isProfileDirty && (
              <Button
                type="button"
                variant="signal"
                disabled={isSaving}
                onClick={async () => {
                  const action = pendingNav;
                  const ok = await saveProfile();
                  if (ok) {
                    setPendingNav(null);
                    setIsArticleDirty(false);
                    if (action) applyPendingAction(action);
                  }
                }}
                className="text-xs font-bold min-h-11 sm:min-h-10"
              >
                {isSaving ? "Menyimpan…" : "Simpan & Lanjutkan"}
              </Button>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
