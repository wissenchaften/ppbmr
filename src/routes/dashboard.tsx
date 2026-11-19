import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, useMemo } from "react";
import { toast } from "sonner";
import {
  Building2,
  BookOpen,
  Sparkles,
  ExternalLink,
  Plus,
  MapPin,
  Clock,
  Phone,
  Share2,
  FileText,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Edit3,
  Trash2,
  Info,
  CheckCircle2,
  Tag,
  Globe,
  Eye,
  MessageCircle,
  Loader2,
  ChevronDown,
  ChevronUp,
  Check,
  Copy,
  ShieldCheck,
  Megaphone,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { WorkshopLogo } from "@/components/WorkshopLogo";
import { parseMapsLink, businessMapsUrl } from "@/lib/maps";
import { useServerFn } from "@tanstack/react-start";
import { autofillFromMaps, resolveMapsLink } from "@/lib/autofill.functions";
import type { Tables } from "@/integrations/supabase/types";
import { ImageUploader } from "@/components/ImageUploader";
import { MarkdownEditor } from "@/components/MarkdownEditor";
import { TagInput } from "@/components/TagInput";
import { WorkshopLogoUploader } from "@/components/WorkshopLogoUploader";
import { ChipInput } from "@/components/ChipInput";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { deleteArticleCover } from "@/lib/storage";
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

interface DashboardSearchParams {
  tab?: "profile" | "articles";
  sub?: "list" | "write";
}

export const Route = createFileRoute("/dashboard")({
  validateSearch: (search: Record<string, unknown>): DashboardSearchParams => ({
    tab: search["tab"] === "articles" ? "articles" : "profile",
    sub: search["sub"] === "write" ? "write" : "list",
  }),
  head: () => ({
    meta: [
      { title: "Bengkel Saya — PPBMR" },
      {
        name: "description",
        content: "Kelola profil bengkel dan kirim artikel untuk ditinjau admin.",
      },
      { property: "og:title", content: "Bengkel Saya — PPBMR" },
      { property: "og:description", content: "Dasbor anggota bengkel PPBMR." },
    ],
  }),
  component: Dashboard,
});

const DEFAULT_STATUS = {
  label: "Menunggu Review",
  className: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20",
} as const;

const STATUS: Record<string, { label: string; className: string }> = {
  draft: {
    label: "Draf",
    className: "bg-muted text-muted-foreground border-border",
  },
  pending: DEFAULT_STATUS,
  published: {
    label: "Terbit",
    className: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20",
  },
  rejected: {
    label: "Ditolak",
    className: "bg-destructive/10 text-destructive border-destructive/20",
  },
};

function Dashboard() {
  const { session, loading } = useAuth();
  const navigate = Route.useNavigate();
  const { tab = "profile", sub = "list" } = Route.useSearch();
  const uid = session?.user.id;

  const { data: mine = [] } = useQuery({
    queryKey: ["my-workshops", uid],
    enabled: !!uid,
    queryFn: async () =>
      (await supabase.from("workshops").select("*").eq("owner_id", uid!)).data ?? [],
  });

  const [activeId, setActiveId] = useState<string>();
  const active = mine.find((w) => w.id === activeId) ?? mine[0];

  const handleTabChange = (nextTab: string) => {
    navigate({
      search: (prev) => ({
        ...prev,
        tab: nextTab === "articles" ? "articles" : "profile",
      }),
      replace: true,
    });
  };

  const handleSubChange = (nextSub: "list" | "write") => {
    navigate({
      search: (prev) => ({
        ...prev,
        tab: "articles",
        sub: nextSub,
      }),
      replace: true,
    });
  };

  if (loading) return null;
  if (!session)
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="text-2xl font-black text-primary">Akses Terbatas</h1>
        <p className="mt-2 text-muted-foreground">
          Silakan masuk terlebih dahulu untuk mengelola bengkel Anda.
        </p>
        <Link to="/auth" className="mt-4 inline-block font-semibold text-primary underline">
          Masuk Sekarang →
        </Link>
      </div>
    );

  if (mine.length === 0)
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <Building2 className="h-7 w-7" />
        </div>
        <h1 className="mt-4 text-3xl font-black text-primary">Bengkel Belum Terhubung</h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
          Akun Anda (<span className="font-semibold text-foreground">{session.user.email}</span>)
          belum dihubungkan ke bengkel terdaftar. Silakan hubungi pengurus PPBMR agar akun Anda
          diberi akses.
        </p>
      </div>
    );

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-10">
      {/* Workshop Switcher (if user owns multiple workshops) */}
      {mine.length > 1 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-muted/30 p-2">
          <span className="text-xs font-bold text-muted-foreground pl-2">Pilih Bengkel:</span>
          {mine.map((w) => (
            <Button
              key={w.id}
              size="sm"
              variant={active?.id === w.id ? "default" : "ghost"}
              onClick={() => setActiveId(w.id)}
              className="text-xs font-bold"
            >
              {w.name}
            </Button>
          ))}
        </div>
      )}

      {/* Hero Summary Card */}
      {active && (
        <div className="relative overflow-hidden rounded-3xl border border-border bg-card p-6 shadow-xs sm:p-8">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <WorkshopLogo
                name={active.name}
                url={active.logo_url}
                className="h-16 w-16 rounded-2xl shadow-xs shrink-0"
              />
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-black tracking-tight sm:text-3xl text-foreground">
                    {active.name}
                  </h1>
                  <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-bold text-primary">
                    Anggota PPBMR
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" /> {active.area}
                  </span>
                  {active.hours && (
                    <span className="flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" /> {active.hours}
                    </span>
                  )}
                  {active.phone && (
                    <span className="flex items-center gap-1">
                      <Phone className="h-3.5 w-3.5" /> {active.phone}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <Button
              asChild
              variant="outline"
              size="sm"
              className="shrink-0 gap-1.5 self-start sm:self-center font-bold"
            >
              <Link to="/bengkel/$slug" params={{ slug: active.slug }}>
                Lihat Halaman Publik <ExternalLink className="h-3.5 w-3.5 ml-0.5" />
              </Link>
            </Button>
          </div>
        </div>
      )}

      {/* Main Tabs Navigation */}
      <Tabs value={tab} onValueChange={handleTabChange} className="space-y-6">
        <TabsList className="grid w-full grid-cols-2 p-1 rounded-2xl bg-muted/60 h-12">
          <TabsTrigger
            value="profile"
            className="rounded-xl font-bold text-sm data-[state=active]:bg-background data-[state=active]:text-primary data-[state=active]:shadow-xs"
          >
            <Building2 className="mr-2 h-4 w-4" /> Profil & Informasi Bengkel
          </TabsTrigger>
          <TabsTrigger
            value="articles"
            className="rounded-xl font-bold text-sm data-[state=active]:bg-background data-[state=active]:text-primary data-[state=active]:shadow-xs"
          >
            <BookOpen className="mr-2 h-4 w-4" /> Artikel Bengkel
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Profil Bengkel */}
        <TabsContent value="profile" className="mt-0 focus-visible:outline-none">
          {active && <ProfileForm w={active} uid={uid!} />}
        </TabsContent>

        {/* Tab 2: Artikel Bengkel */}
        <TabsContent value="articles" className="mt-0 focus-visible:outline-none">
          {active && (
            <ArticleSection w={active} uid={uid!} sub={sub} onSubChange={handleSubChange} />
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

const AREAS = [
  "Kota Malang",
  "Kabupaten Malang",
  "Kota Batu",
  "Mojokerto",
  "Lamongan",
  "Jombang",
  "Blitar",
  "Pasuruan",
  "Sidoarjo",
  "Tuban",
  "Jawa Timur Lainnya",
] as const;

const POPULAR_SERVICES = [
  "Ganti Oli & Filter",
  "Tune Up Mesin",
  "Spooring & Balancing",
  "Servis AC Mobil",
  "Perbaikan Kaki-kaki",
  "Overhaul Mesin",
  "Kelistrikan & Audio",
  "Rem & Kopling",
  "Cat & Body Repair",
  "Ganti Aki & Dinamo",
];

const POPULAR_BENEFITS = [
  "Garansi Servis",
  "Ruang Tunggu Ber-AC",
  "Free Wi-Fi",
  "Kopi & Teh Gratis",
  "Ruang Tunggu Merokok",
  "Musholla Nyaman",
  "Gratis Cek 20 Titik Kendaraan",
  "Layanan Antar-Jemput Mobil",
  "Tersedia Pembayaran QRIS / Debit",
];

const HOURS_PRESETS = [
  "Senin - Sabtu: 08.00–17.00",
  "Setiap Hari: 08.00–17.00",
  "Senin - Jumat: 08.00–16.00, Sabtu: 08.00–14.00",
  "24 Jam (Layanan Panggilan Darurat)",
];

function cleanPhoneToWhatsapp(val: string): string {
  const raw = val.trim();
  if (!raw) return "";
  if (raw.startsWith("https://wa.me/")) return raw;
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("62")) return `https://wa.me/${digits}`;
  if (digits.startsWith("0")) return `https://wa.me/62${digits.slice(1)}`;
  return `https://wa.me/${digits}`;
}

function getPhoneDisplay(waUrl: string): string {
  if (!waUrl) return "";
  if (waUrl.startsWith("https://wa.me/")) {
    const num = waUrl.replace("https://wa.me/", "");
    if (num.startsWith("62")) return "0" + num.slice(2);
    return num;
  }
  return waUrl;
}

function normalizeInstagram(val: string): string {
  const t = val.trim();
  if (!t) return "";
  const match = t.match(/(?:instagram\.com\/)?@?([a-zA-Z0-9._]+)/);
  return match ? `https://instagram.com/${match[1]}` : t;
}

function getInstagramHandle(val: string): string {
  if (!val) return "";
  return val.replace(/^https?:\/\/(?:www\.)?instagram\.com\//, "").replace(/^@/, "");
}

function normalizeTikTok(val: string): string {
  const t = val.trim();
  if (!t) return "";
  const match = t.match(/(?:tiktok\.com\/)?@?([a-zA-Z0-9._]+)/);
  return match ? `https://tiktok.com/@${match[1]}` : t;
}

function getTikTokHandle(val: string): string {
  if (!val) return "";
  return val.replace(/^https?:\/\/(?:www\.)?tiktok\.com\/@?/, "").replace(/^@/, "");
}

function normalizeYouTube(val: string): string {
  const t = val.trim();
  if (!t) return "";
  if (t.startsWith("http://") || t.startsWith("https://")) return t;
  return `https://youtube.com/@${t.replace(/^@/, "")}`;
}

function getYouTubeHandle(val: string): string {
  if (!val) return "";
  return val.replace(/^https?:\/\/(?:www\.)?youtube\.com\/@?/, "").replace(/^@/, "");
}

function normalizeFacebook(val: string): string {
  const t = val.trim();
  if (!t) return "";
  if (t.startsWith("http://") || t.startsWith("https://")) return t;
  return `https://facebook.com/${t}`;
}

function getFacebookHandle(val: string): string {
  if (!val) return "";
  return val.replace(/^https?:\/\/(?:www\.)?facebook\.com\//, "");
}

function normalizeWebsite(val: string): string {
  const t = val.trim();
  if (!t) return "";
  if (t.startsWith("http://") || t.startsWith("https://")) return t;
  return `https://${t}`;
}

const PROMO_PRESETS = [
  {
    id: "ganti-oli",
    name: "Ganti Oli + Filter",
    title: "Diskon 20% Paket Servis Ganti Oli + Filter Gratis!",
    text: "Berlaku untuk semua tipe mobil bensin dan diesel. Sudah termasuk gratis general checkup 15 titik vital kendaraan.",
  },
  {
    id: "tune-up",
    name: "Tune Up Hemat",
    title: "Paket Tune Up Komprehensif & Uji Emisi Hemat",
    text: "Pembersihan throttle body, injektor, ruang bakar, dan busi. Tarikan mesin kembali responsif dan konsumsi BBM lebih irit.",
  },
  {
    id: "servis-ac",
    name: "Servis AC Dingin",
    title: "Promo Spesial AC Dingin: Cuci Evaporator + Cek Freon",
    text: "Kabin lebih sejuk, segar, dan bebas bau! Diskon 25% pengerjaan pembersihan blower evaporator dan pengisian freon.",
  },
  {
    id: "kaki-kaki",
    name: "Cek Rem & Kaki-Kaki",
    title: "Gratis Pengecekan 25 Titik Kaki-Kaki & Sistem Rem",
    text: "Pastikan berkendara aman tanpa bunyi gluduk-gluduk. Bebas biaya inspeksi jika pengerjaan servis dilakukan di bengkel kami.",
  },
  {
    id: "liburan",
    name: "Paket Liburan / Mudik",
    title: "Paket Servis Siap Liburan & Mudik Aman Keluarga",
    text: "Pengecekan total: rem, radiator pendingin, aki, pelumas oli mesin & gardan, serta kondisi ban sebelum perjalanan jauh.",
  },
];

const PROMO_VALIDITY_CHIPS = [
  "Berlaku s/d akhir bulan ini",
  "Khusus booking hari kerja (Senin–Kamis)",
  "Hanya untuk 10 pelanggan pertama / hari",
  "Berlaku selama kuota promo tersedia",
];

const STORY_TEMPLATES = [
  {
    id: "sejarah-dedikasi",
    badge: "Sejarah & Nilai",
    title: "Sejarah & Dedikasi Layanan Bengkel",
    desc: "Cocok untuk menceritakan asal-usul bengkel, integritas pengerjaan, dan kejujuran estimasi biaya.",
    content: `## Sejarah & Perjalanan Kami
Berdiri sejak tahun [Tahun Berdiri], bengkel kami berawal dari komitmen sederhana: menghadirkan pelayanan servis mobil yang jujur, transparan, dan dapat diandalkan oleh masyarakat di wilayah [Nama Wilayah/Kota].

## Visi & Standar Pelayanan
Bagi kami, setiap kendaraan pelanggan diperlakukan selayaknya mobil keluarga sendiri. Kami selalu mengedepankan:
- **Transparansi Biaya:** Estimasi biaya dan persetujuan pelanggan selalu dilakukan sebelum pengerjaan dimulai.
- **Kualitas Suku Cadang:** Pilihan sparepart original atau aftermarket berkualitas terbaik dengan garansi pasang.
- **Teknisi Berpengalaman:** Ditangani oleh mekanik profesional berdedikasi tinggi yang memahami standar keselamatan berkendara.

Kami bangga menjadi bagian dari paguyuban PPBMR untuk menjunjung tinggi kode etik dan standar mutu perbengkelan mobil.`,
  },
  {
    id: "spesialisasi-teknisi",
    badge: "Keahlian & Mesin",
    title: "Keahlian Teknisi & Spesialisasi Kendaraan",
    desc: "Sorot alat scanner OBD-II modern, keahlian kelistrikan/injeksi, overhoul, dan merk mobil yang ditangani.",
    content: `## Spesialisasi & Kapabilitas Teknis
Bengkel kami diperkuat oleh tim mekanik berpengalaman yang menguasai berbagai sistem kendaraan modern:
- **Sistem Injeksi & Kelistrikan:** Diagnostik scanner OBD-II canggih, reset ECU, kalibrasi sensor, dan penanganan kelistrikan bodi.
- **Mesin & Transmisi:** Perawatan berkala, tune up komprehensif, overhoul mesin bensin & diesel, serta servis transmisi matic/manual.
- **Kaki-Kaki & Sistem Rem:** Pengecekan suspensi, bushing arm, rack steer, dan perawatan sistem rem ABS.
- **AC & Sistem Pendingin Mobil:** Flushing oli kompresor otomatis, kuras freon komputerisasi, dan pembersihan evaporator tanpa bongkar dashboard.

## Merk & Tipe Mobil yang Kami Layani
Kami melayani perawatan berkala untuk kendaraan pabrikan Jepang, Korea, Eropa, maupun Amerika, mulai dari transmisi manual hingga matic CVT/AT modern.`,
  },
  {
    id: "fasilitas-garansi",
    badge: "Fasilitas & Garansi",
    title: "Fasilitas Bengkel & Garansi Pengerjaan",
    desc: "Tampilkan kenyamanan ruang tunggu AC, transparansi kerja pit, dan kepastian garansi servis.",
    content: `## Fasilitas Ruang Tunggu & Area Kerja
Kenyamanan Anda selama proses perbaikan mobil adalah prioritas kami. Nikmati berbagai fasilitas yang tersedia:
- **Ruang Tunggu Ber-AC:** Tempat duduk nyaman, akses Wi-Fi kencang, charging station, serta sajian kopi dan teh gratis.
- **Transparansi Area Pit:** Kaca pandang transparan ke area pengerjaan servis sehingga Anda dapat melihat langsung proses kerja teknisi.
- **Peralatan Modern & Terkalibrasi:** Hydraulic car lift resmi, computerized wheel balancer, dan battery tester digital untuk akurasi pengecekan.

## Jaminan Garansi Layanan Servis
Setiap pekerjaan servis berkala dan penggantian suku cadang di bengkel kami dilindungi oleh garansi pengerjaan. Jika timbul keluhan setelah servis, silakan kembali dan tim kami siap melakukan pengecekan ulang tanpa biaya tambahan.`,
  },
];

const WRITING_TIPS = [
  {
    title: "1. Ceritakan Pengalaman & Kejujuran",
    desc: "Pelanggan memilih bengkel karena rasa percaya. Ceritakan berapa lama bengkel berdiri dan komitmen kejujuran dalam estimasi biaya.",
  },
  {
    title: "2. Jelaskan Alat Diagnostik Modern",
    desc: "Sebutkan jika bengkel memiliki car lift, scanner ECU OBD-II, atau mesin kuras oli matic agar calon pelanggan merasa mobilnya ditangani dengan tepat.",
  },
  {
    title: "3. Tampilkan Jaminan & Kenyamanan",
    desc: "Sebutkan garansi servis yang diberikan dan fasilitas ruang tunggu AC / Wi-Fi agar pelanggan merasa tenang saat menunggu mobil dikerjakan.",
  },
];

function ProfileForm({ w, uid }: { w: Tables<"workshops">; uid: string }) {
  const qc = useQueryClient();
  const empty = {
    name: "",
    address: "",
    area: "Kota Malang",
    services: [] as string[],
    maps_url: "",
    logo_url: "",
    organization_profile: "",
    description: "",
    benefits: [] as string[],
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
  };

  const [f, setF] = useState(empty);
  const [isPromoActive, setIsPromoActive] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showWritingTips, setShowWritingTips] = useState(false);
  const [pendingTemplate, setPendingTemplate] = useState<{
    id: string;
    badge: string;
    title: string;
    desc: string;
    content: string;
  } | null>(null);
  const [isTemplateDialogOpen, setIsTemplateDialogOpen] = useState(false);
  const [copiedWaMessage, setCopiedWaMessage] = useState(false);

  useEffect(() => {
    setF({
      name: w.name,
      address: w.address,
      area: w.area,
      services: Array.isArray(w.services) ? w.services : [],
      maps_url: w.maps_url ?? "",
      logo_url: w.logo_url ?? "",
      organization_profile: w.organization_profile ?? "",
      description: w.description ?? "",
      benefits: Array.isArray(w.benefits) ? w.benefits : [],
      phone: w.phone ?? "",
      hours: w.hours ?? "",
      website: w.website ?? "",
      instagram: w.instagram ?? "",
      facebook: w.facebook ?? "",
      youtube: w.youtube ?? "",
      tiktok: w.tiktok ?? "",
      whatsapp: w.whatsapp ?? "",
      profile_article: w.profile_article ?? "",
      promo_title: w.promo_title ?? "",
      promo_text: w.promo_text ?? "",
    });
    setIsPromoActive(Boolean(w.promo_title || w.promo_text));
  }, [w]);

  const runAutofill = useServerFn(autofillFromMaps);
  const runResolveMaps = useServerFn(resolveMapsLink);
  const [filling, setFilling] = useState(false);
  const [resolvingMaps, setResolvingMaps] = useState(false);
  const [resolved, setResolved] = useState("");
  const [detectedBusinessName, setDetectedBusinessName] = useState<string | null>(null);

  // Real-time Coordinate Detection from Maps Link
  const parsedPoint = useMemo(() => {
    if (f.maps_url.trim()) {
      const pt = parseMapsLink(f.maps_url);
      if (pt) return pt;
    }
    if (resolved) {
      const pt = parseMapsLink(resolved);
      if (pt) return pt;
    }
    if (w.lat != null && w.lng != null && !f.maps_url.trim()) {
      return { lat: w.lat, lng: w.lng };
    }
    if (w.lat != null && w.lng != null && f.maps_url.trim() === (w.maps_url ?? "").trim()) {
      return { lat: w.lat, lng: w.lng };
    }
    return null;
  }, [f.maps_url, resolved, w.lat, w.lng, w.maps_url]);

  // Resolusi link Google Maps (khususnya shortlink maps.app.goo.gl) ke target profil bisnis nyata
  async function handleResolveMaps(urlToResolve?: string) {
    const target = (urlToResolve ?? f.maps_url).trim();
    if (!target) return;
    setResolvingMaps(true);
    try {
      const res = await runResolveMaps({ data: { mapsUrl: target } });
      if (res.resolvedUrl) {
        setResolved(res.resolvedUrl);
      }
      if (res.placeName) {
        setDetectedBusinessName(res.placeName);
        if (!f.name.trim()) {
          setF((prev) => ({ ...prev, name: res.placeName ?? prev.name }));
        }
      }
      if (res.lat != null && res.lng != null) {
        toast.success(
          res.placeName
            ? `Titik bisnis "${res.placeName}" berhasil terdeteksi!`
            : "Titik koordinat berhasil dideteksi!",
        );
      }
    } catch {
      /* abaikan kegagalan jaringan */
    } finally {
      setResolvingMaps(false);
    }
  }

  // Profile Completion Calculation
  const completion = useMemo(() => {
    const checks = [
      { label: "Nama Bengkel", done: Boolean(f.name.trim()) },
      { label: "Alamat Lengkap", done: Boolean(f.address.trim()) },
      { label: "Logo Bengkel", done: Boolean(f.logo_url) },
      { label: "Titik Lokasi Maps", done: Boolean(parsedPoint) },
      { label: "Layanan Unggulan", done: f.services.length > 0 },
      { label: "Nomor WhatsApp", done: Boolean(f.whatsapp.trim()) },
      { label: "Jam Operasional", done: Boolean(f.hours.trim()) },
      { label: "Deskripsi Slogan", done: Boolean(f.description.trim()) },
    ];
    const completed = checks.filter((c) => c.done).length;
    const percentage = Math.round((completed / checks.length) * 100);
    const missing = checks.filter((c) => !c.done).map((c) => c.label);
    return { percentage, missing, completed, total: checks.length };
  }, [f, parsedPoint]);

  async function autofill() {
    setFilling(true);
    try {
      const r = await runAutofill({
        data: { mapsUrl: f.maps_url.trim(), website: f.website.trim() || undefined },
      });
      const s = (k: string) => (typeof r[k] === "string" && (r[k] as string).trim()) || "";
      const a = (k: string) => (Array.isArray(r[k]) ? (r[k] as string[]) : []);
      setResolved(s("resolvedUrl"));

      setF((p) => ({
        ...p,
        name: s("name") || p.name,
        address: s("address") || p.address,
        phone: s("phone") || p.phone,
        hours: s("hours") || p.hours,
        services: a("services").length > 0 ? a("services") : p.services,
        benefits: a("benefits").length > 0 ? a("benefits") : p.benefits,
        organization_profile: s("organization_profile") || p.organization_profile,
        description: s("description") || p.description,
        profile_article: s("profile_article") || p.profile_article,
        promo_title: s("promo_title") || p.promo_title,
        promo_text: s("promo_text") || p.promo_text,
        website: s("website") || p.website,
        instagram: s("instagram") || p.instagram,
        facebook: s("facebook") || p.facebook,
        youtube: s("youtube") || p.youtube,
        tiktok: s("tiktok") || p.tiktok,
        whatsapp: s("whatsapp") || p.whatsapp,
      }));
      if (s("promo_title") || s("promo_text")) {
        setIsPromoActive(true);
      }
      toast.success(
        s("website")
          ? "Profil berhasil diisi otomatis dari Google Maps & website bengkel!"
          : "Website bengkel tidak ditemukan; profil diisi dari Google Maps saja.",
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal mengisi otomatis");
    } finally {
      setFilling(false);
    }
  }

  async function save() {
    setIsSaving(true);
    let lat = w.lat;
    let lng = w.lng;
    if (f.maps_url.trim()) {
      let point = parseMapsLink(f.maps_url) ?? (resolved ? parseMapsLink(resolved) : null);
      if (!point && f.maps_url.trim() !== (w.maps_url ?? "").trim()) {
        try {
          const res = await runResolveMaps({ data: { mapsUrl: f.maps_url.trim() } });
          if (res.lat != null && res.lng != null) {
            point = { lat: res.lat, lng: res.lng };
            if (res.resolvedUrl) setResolved(res.resolvedUrl);
            if (res.placeName) setDetectedBusinessName(res.placeName);
          }
        } catch {
          /* ignore */
        }
      }

      if (point) {
        lat = point.lat;
        lng = point.lng;
      } else if (lat == null || lng == null) {
        toast.error(
          "Link peta tidak berisi titik lokasi. Tempel link Google Maps yang valid atau klik tombol Deteksi Titik.",
        );
        setIsSaving(false);
        return;
      }
    }

    const { error } = await supabase
      .from("workshops")
      .update({
        name: f.name.trim() || w.name,
        address: f.address.trim() || w.address,
        area: f.area,
        services: f.services.filter(Boolean),
        maps_url: f.maps_url.trim() || null,
        lat,
        lng,
        logo_url: f.logo_url || null,
        organization_profile: f.organization_profile.trim() || null,
        description: f.description.trim() || null,
        benefits: f.benefits.filter(Boolean),
        phone: f.phone.trim() || null,
        hours: f.hours.trim() || null,
        website: normalizeWebsite(f.website) || null,
        instagram: normalizeInstagram(f.instagram) || null,
        facebook: normalizeFacebook(f.facebook) || null,
        youtube: normalizeYouTube(f.youtube) || null,
        tiktok: normalizeTikTok(f.tiktok) || null,
        whatsapp: cleanPhoneToWhatsapp(f.whatsapp) || null,
        profile_article: f.profile_article.trim() || null,
        promo_title: isPromoActive ? f.promo_title.trim() || null : null,
        promo_text: isPromoActive ? f.promo_text.trim() || null : null,
      })
      .eq("id", w.id);

    setIsSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Profil bengkel berhasil diperbarui!");
    qc.invalidateQueries();
  }

  const handleApplyPromoPreset = (preset: (typeof PROMO_PRESETS)[number]) => {
    setF((prev) => ({
      ...prev,
      promo_title: preset.title,
      promo_text: preset.text,
    }));
    toast.success(`Preset promo "${preset.name}" berhasil diterapkan!`);
  };

  const handleAddValidity = (chipText: string) => {
    const current = f.promo_text.trim();
    if (current.includes(chipText)) {
      toast.info("Ketentuan ini sudah tercantum di dalam detail promo.");
      return;
    }
    const nextText = current ? `${current}\n• Ketentuan: ${chipText}` : `• Ketentuan: ${chipText}`;
    setF({ ...f, promo_text: nextText });
    toast.success("Masa berlaku ditambahkan ke detail promo.");
  };

  const handleSelectTemplate = (tpl: (typeof STORY_TEMPLATES)[number]) => {
    if (f.profile_article.trim()) {
      setPendingTemplate(tpl);
      setIsTemplateDialogOpen(true);
    } else {
      setF((prev) => ({ ...prev, profile_article: tpl.content }));
      toast.success(`Template "${tpl.title}" berhasil diterapkan!`);
    }
  };

  const handleApplyPendingTemplate = (mode: "replace" | "append") => {
    if (!pendingTemplate) return;
    if (mode === "replace") {
      setF((prev) => ({ ...prev, profile_article: pendingTemplate.content }));
      toast.success("Template draf berhasil menggantikan isi tulisan sebelumnya.");
    } else {
      setF((prev) => ({
        ...prev,
        profile_article: prev.profile_article
          ? `${prev.profile_article}\n\n${pendingTemplate.content}`
          : pendingTemplate.content,
      }));
      toast.success("Template draf berhasil disisipkan di bawah tulisan saat ini.");
    }
    setIsTemplateDialogOpen(false);
    setPendingTemplate(null);
  };

  const simulatedWaText = `Halo ${f.name.trim() || w.name}, saya tertarik dengan promo "${f.promo_title.trim() || "Promo Spesial Hari Ini"}" yang ada di website PPBMR. Apakah kuotanya masih tersedia untuk booking servis?`;

  const handleCopyWaSimulation = () => {
    navigator.clipboard.writeText(simulatedWaText);
    setCopiedWaMessage(true);
    toast.success("Pesan simulasi WhatsApp berhasil disalin!");
    setTimeout(() => setCopiedWaMessage(false), 2000);
  };

  const rawWaNumber = getPhoneDisplay(f.whatsapp);
  const waTestLink = cleanPhoneToWhatsapp(f.whatsapp);

  return (
    <div className="space-y-8 pb-16">
      {/* Profile Completion Header Progress */}
      <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-signal" />
            <span className="font-extrabold text-sm text-foreground">
              Tingkat Kelengkapan Profil Bengkel:
            </span>
            <span
              className={`font-black text-sm px-2 py-0.5 rounded-full ${
                completion.percentage === 100
                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                  : completion.percentage >= 60
                    ? "bg-amber-500/10 text-amber-700 dark:text-amber-400"
                    : "bg-destructive/10 text-destructive"
              }`}
            >
              {completion.percentage}%
            </span>
          </div>
          <span className="text-xs text-muted-foreground">
            {completion.completed} dari {completion.total} informasi utama terisi
          </span>
        </div>

        {/* Progress Bar */}
        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
          <div
            className={`h-full transition-all duration-500 rounded-full ${
              completion.percentage === 100
                ? "bg-emerald-500"
                : completion.percentage >= 60
                  ? "bg-primary"
                  : "bg-amber-500"
            }`}
            style={{ width: `${completion.percentage}%` }}
          />
        </div>

        {completion.missing.length > 0 && (
          <p className="text-xs text-muted-foreground">
            Saran untuk melengkapi:{" "}
            <span className="text-foreground font-medium">{completion.missing.join(", ")}</span>
          </p>
        )}
      </div>

      {/* Kartu 1: Identitas & Lokasi */}
      <section className="rounded-2xl border border-border bg-card p-6 shadow-xs space-y-5">
        <div className="flex items-center gap-2 border-b pb-3">
          <div className="rounded-lg bg-primary/10 p-2 text-primary">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-black text-foreground">Identitas & Lokasi Bengkel</h2>
            <p className="text-xs text-muted-foreground">
              Informasi nama resmi, logo, wilayah operasional, dan titik navigasi peta.
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label className="mb-1.5 block font-bold">Nama Bengkel</Label>
            <Input
              value={f.name}
              onChange={(e) => setF({ ...f, name: e.target.value })}
              placeholder="Nama resmi bengkel Anda"
              className="text-sm"
            />
          </div>

          <div className="sm:col-span-2 space-y-1.5">
            <Label className="block font-bold">Wilayah Operasional</Label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {AREAS.map((areaOption) => {
                const isSelected = f.area === areaOption;
                return (
                  <button
                    key={areaOption}
                    type="button"
                    onClick={() => setF({ ...f, area: areaOption })}
                    className={`flex items-center justify-between rounded-xl border p-3 text-left transition-all ${
                      isSelected
                        ? "border-primary bg-primary/5 text-primary ring-1 ring-primary shadow-xs font-bold"
                        : "border-border bg-card hover:bg-muted/50 text-foreground"
                    }`}
                  >
                    <span className="text-xs">{areaOption}</span>
                    <div
                      className={`h-4 w-4 rounded-full border flex items-center justify-center ${
                        isSelected ? "border-primary bg-primary" : "border-muted-foreground/40"
                      }`}
                    >
                      {isSelected && <div className="h-1.5 w-1.5 rounded-full bg-white" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="sm:col-span-2">
            <Label className="mb-1.5 block font-bold">Alamat Lengkap</Label>
            <Input
              value={f.address}
              onChange={(e) => setF({ ...f, address: e.target.value })}
              placeholder="Contoh: Jl. Soekarno Hatta No. 12, Lowokwaru, Kota Malang"
              className="text-sm"
            />
          </div>

          <div className="sm:col-span-2 space-y-2">
            <div className="flex items-center justify-between">
              <Label className="font-bold">Link Google Maps / Google Bisnisku</Label>
              <span className="text-xs text-muted-foreground">
                Mendeteksi profil & koordinat bisnis
              </span>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <Input
                placeholder="https://maps.app.goo.gl/… atau link tempat Google Maps"
                value={f.maps_url}
                onChange={(e) => setF({ ...f, maps_url: e.target.value })}
                onBlur={() => {
                  if (f.maps_url.trim() && f.maps_url !== (w.maps_url ?? "")) {
                    void handleResolveMaps();
                  }
                }}
                className="text-xs flex-1"
              />
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  disabled={resolvingMaps || !f.maps_url.trim()}
                  onClick={() => void handleResolveMaps()}
                  className="gap-1.5 text-xs font-bold h-9"
                  title="Deteksi titik koordinat dan nama bisnis dari link Maps"
                >
                  {resolvingMaps ? (
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  ) : (
                    <Sparkles className="h-4 w-4 text-primary" />
                  )}
                  {resolvingMaps ? "Mendeteksi…" : "Deteksi Titik"}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={filling || !f.maps_url.trim()}
                  onClick={() => void autofill()}
                  className="gap-1.5 text-xs font-bold h-9"
                  title="Isi otomatis seluruh data profil bengkel menggunakan AI"
                >
                  <Sparkles className="h-4 w-4 text-signal" />
                  {filling ? "Mengisi…" : "Isi Otomatis (AI)"}
                </Button>
              </div>
            </div>

            {/* Coordinate & Business Status Feedback */}
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              {parsedPoint ? (
                <>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-lg px-2.5 py-1">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Titik Bisnis Terhubung:{" "}
                    <span className="font-bold text-foreground">
                      {detectedBusinessName || f.name || "Titik Peta"}
                    </span>{" "}
                    <span className="font-mono text-[11px] opacity-80">
                      ({parsedPoint.lat.toFixed(6)}, {parsedPoint.lng.toFixed(6)})
                    </span>
                  </span>
                  <a
                    href={businessMapsUrl({
                      mapsUrl: resolved || f.maps_url,
                      name: detectedBusinessName || f.name || w.name,
                      address: f.address || w.address,
                      lat: parsedPoint.lat,
                      lng: parsedPoint.lng,
                    })}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-primary hover:underline font-bold"
                  >
                    <ExternalLink className="h-3 w-3" /> Uji Titik Bisnis di Google Maps
                  </a>
                </>
              ) : resolvingMaps ? (
                <span className="inline-flex items-center gap-1.5 text-xs text-primary bg-primary/10 border border-primary/20 rounded-lg px-2.5 py-1">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Mendeteksi profil bisnis dari
                  link Google Maps…
                </span>
              ) : f.maps_url.trim() ? (
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs text-amber-700 dark:text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded-lg px-2.5 py-1">
                    <AlertCircle className="h-3.5 w-3.5" /> Link belum terurai. Klik &quot;Deteksi
                    Titik&quot; untuk mengurai koordinat bisnis.
                  </span>
                </div>
              ) : null}
            </div>
          </div>

          <div className="sm:col-span-2 pt-1">
            <Label className="mb-1.5 block font-bold">Logo Bengkel</Label>
            <WorkshopLogoUploader
              value={f.logo_url}
              onChange={(url) => setF({ ...f, logo_url: url })}
              workshopId={w.id}
              userId={uid}
              workshopName={f.name || w.name}
              disabled={isSaving}
            />
          </div>
        </div>
      </section>

      {/* Kartu 2: Layanan & Jam Operasional */}
      <section className="rounded-2xl border border-border bg-card p-6 shadow-xs space-y-5">
        <div className="flex items-center gap-2 border-b pb-3">
          <div className="rounded-lg bg-primary/10 p-2 text-primary">
            <Clock className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-black text-foreground">Layanan & Jam Operasional</h2>
            <p className="text-xs text-muted-foreground">
              Jadwal buka dan daftar spesialisasi servis serta fasilitas yang ditawarkan.
            </p>
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label className="block font-bold">Jam Operasional</Label>
            <Input
              placeholder="Contoh: Senin - Sabtu: 08.00–17.00"
              value={f.hours}
              onChange={(e) => setF({ ...f, hours: e.target.value })}
              className="text-xs"
            />
            {/* Quick Hours Presets */}
            <div className="space-y-1 pt-1">
              <span className="text-[11px] text-muted-foreground block font-medium">
                Pilihan jadwal cepat:
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {HOURS_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setF({ ...f, hours: preset })}
                    className="rounded-full border border-dashed border-border bg-muted/40 hover:bg-muted hover:text-foreground px-2.5 py-0.5 text-[10px] text-muted-foreground transition-colors"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <Label className="mb-1.5 block font-bold">Deskripsi Singkat / Slogan</Label>
            <Input
              placeholder="Contoh: Spesialis kaki-kaki & AC mobil terpercaya di Malang"
              value={f.description}
              onChange={(e) => setF({ ...f, description: e.target.value })}
              className="text-xs"
            />
          </div>

          <div className="sm:col-span-2 space-y-1.5">
            <Label className="block font-bold">
              Layanan Unggulan ({f.services.length} Layanan Ditambahkan)
            </Label>
            <ChipInput
              items={f.services}
              onChange={(items) => setF({ ...f, services: items })}
              suggestions={POPULAR_SERVICES}
              placeholder="Ketik layanan servis baru (misal: Tune Up Mesin) lalu tekan Enter..."
            />
          </div>

          <div className="sm:col-span-2 space-y-1.5">
            <Label className="block font-bold">
              Fasilitas & Keuntungan Pelanggan ({f.benefits.length} Fasilitas Ditambahkan)
            </Label>
            <ChipInput
              items={f.benefits}
              onChange={(items) => setF({ ...f, benefits: items })}
              suggestions={POPULAR_BENEFITS}
              placeholder="Ketik fasilitas baru (misal: Ruang Tunggu Ber-AC) lalu tekan Enter..."
            />
          </div>
        </div>
      </section>

      {/* Kartu 3: Kontak & Media Sosial */}
      <section className="rounded-2xl border border-border bg-card p-6 shadow-xs space-y-5">
        <div className="flex items-center gap-2 border-b pb-3">
          <div className="rounded-lg bg-primary/10 p-2 text-primary">
            <Share2 className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-black text-foreground">Kontak & Media Sosial</h2>
            <p className="text-xs text-muted-foreground">
              Kanal komunikasi agar calon pelanggan dapat berkonsultasi atau memesan jadwal.
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {/* WhatsApp with Smart Format & Test Chat Button */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="font-bold flex items-center gap-1.5">
                <MessageCircle className="h-4 w-4 text-emerald-600" /> WhatsApp Bengkel
              </Label>
              {f.whatsapp.trim() && (
                <a
                  href={waTestLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 hover:underline"
                >
                  <ExternalLink className="h-3 w-3" /> Tes Chat WA
                </a>
              )}
            </div>
            <div className="relative">
              <Input
                placeholder="08123456789 atau 628123456789"
                value={rawWaNumber}
                onChange={(e) => setF({ ...f, whatsapp: e.target.value })}
                className="text-xs font-mono"
              />
            </div>
            <span className="text-[11px] text-muted-foreground block">
              Cukup ketik nomor biasa (misal 0812...), sistem otomatis mengubahnya menjadi tautan
              chat wa.me.
            </span>
          </div>

          <div>
            <Label className="mb-1.5 block font-bold flex items-center gap-1.5">
              <Phone className="h-4 w-4 text-primary" /> Nomor Telepon Kantor / Bengkel
            </Label>
            <Input
              placeholder="0341-555101 atau 0812..."
              value={f.phone}
              onChange={(e) => setF({ ...f, phone: e.target.value })}
              className="text-xs"
            />
          </div>

          <div>
            <Label className="mb-1.5 block font-bold flex items-center gap-1.5">
              <Globe className="h-4 w-4 text-muted-foreground" /> Website Resmi
            </Label>
            <Input
              placeholder="bengkelanda.com"
              value={f.website}
              onChange={(e) => setF({ ...f, website: e.target.value })}
              className="text-xs"
            />
          </div>

          <div>
            <Label className="mb-1.5 block font-bold">Instagram (Username)</Label>
            <div className="flex items-center rounded-md border border-input bg-background shadow-xs focus-within:ring-1 focus-within:ring-ring">
              <span className="px-2.5 text-xs text-muted-foreground select-none font-mono">
                instagram.com/
              </span>
              <input
                type="text"
                placeholder="nama_bengkel"
                value={getInstagramHandle(f.instagram)}
                onChange={(e) => setF({ ...f, instagram: e.target.value })}
                className="flex-1 bg-transparent py-2 pr-3 text-xs outline-none"
              />
            </div>
          </div>

          <div>
            <Label className="mb-1.5 block font-bold">TikTok (Username)</Label>
            <div className="flex items-center rounded-md border border-input bg-background shadow-xs focus-within:ring-1 focus-within:ring-ring">
              <span className="px-2.5 text-xs text-muted-foreground select-none font-mono">
                tiktok.com/@
              </span>
              <input
                type="text"
                placeholder="nama_bengkel"
                value={getTikTokHandle(f.tiktok)}
                onChange={(e) => setF({ ...f, tiktok: e.target.value })}
                className="flex-1 bg-transparent py-2 pr-3 text-xs outline-none"
              />
            </div>
          </div>

          <div>
            <Label className="mb-1.5 block font-bold">YouTube (Channel / Handle)</Label>
            <div className="flex items-center rounded-md border border-input bg-background shadow-xs focus-within:ring-1 focus-within:ring-ring">
              <span className="px-2.5 text-xs text-muted-foreground select-none font-mono">
                youtube.com/@
              </span>
              <input
                type="text"
                placeholder="bengkelchannel"
                value={getYouTubeHandle(f.youtube)}
                onChange={(e) => setF({ ...f, youtube: e.target.value })}
                className="flex-1 bg-transparent py-2 pr-3 text-xs outline-none"
              />
            </div>
          </div>

          <div className="sm:col-span-2">
            <Label className="mb-1.5 block font-bold">Facebook (Halaman / Profil)</Label>
            <div className="flex items-center rounded-md border border-input bg-background shadow-xs focus-within:ring-1 focus-within:ring-ring">
              <span className="px-2.5 text-xs text-muted-foreground select-none font-mono">
                facebook.com/
              </span>
              <input
                type="text"
                placeholder="bengkel.official"
                value={getFacebookHandle(f.facebook)}
                onChange={(e) => setF({ ...f, facebook: e.target.value })}
                className="flex-1 bg-transparent py-2 pr-3 text-xs outline-none"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Kartu 4: Program Promo Spesial Hari Ini */}
      <section className="rounded-2xl border border-border bg-card p-6 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b pb-4">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl bg-signal/15 p-2.5 text-signal">
              <Megaphone className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-foreground">Program Promo Spesial Hari Ini</h2>
              <p className="text-xs text-muted-foreground">
                Sorotan penawaran terbatas atau diskon servis yang langsung ditampilkan di banner
                teratas halaman profil publik.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto bg-muted/40 px-3 py-1.5 rounded-xl border border-border">
            <span className="text-xs font-bold text-foreground">
              {isPromoActive ? "Status: Aktif" : "Status: Nonaktif"}
            </span>
            <Switch
              checked={isPromoActive}
              onCheckedChange={setIsPromoActive}
              aria-label="Aktifkan Promo"
            />
          </div>
        </div>

        <div className="space-y-6">
          {!isPromoActive ? (
            <div className="rounded-xl border border-dashed border-border bg-muted/15 p-6 text-center space-y-2">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <Tag className="h-5 w-5" />
              </div>
              <h3 className="text-sm font-bold text-foreground">Promo Saat Ini Sedang Nonaktif</h3>
              <p className="text-xs text-muted-foreground max-w-md mx-auto">
                Aktifkan tombol switch di atas untuk memasang diskon servis, promo berkala, atau
                penawaran menarik lainnya bagi calon pelanggan Anda.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsPromoActive(true)}
                className="text-xs font-bold gap-1.5 mt-2"
              >
                <Tag className="h-3.5 w-3.5 text-signal" /> Aktifkan Promo Sekarang
              </Button>
            </div>
          ) : (
            <div className="space-y-5 animate-in fade-in-50 duration-200">
              {/* Promo Quick Presets */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="font-bold text-xs flex items-center gap-1.5 text-foreground">
                    <Sparkles className="h-3.5 w-3.5 text-signal" /> Pilihan Template Promo Cepat
                    (1-Klik Isi)
                  </Label>
                  <span className="text-[11px] text-muted-foreground">
                    Klik salah satu untuk mengisi draf promo otomatis
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {PROMO_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleApplyPromoPreset(preset)}
                      className="rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-semibold text-foreground transition-all hover:border-signal hover:bg-signal/5 hover:text-signal shadow-2xs"
                    >
                      ⚡ {preset.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Form Input Promo */}
              <div className="grid gap-4 sm:grid-cols-1">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <Label className="block font-bold text-xs">Judul Promo Spesial</Label>
                    <span className="text-[11px] text-muted-foreground">
                      {f.promo_title.length}/60 karakter ideal
                    </span>
                  </div>
                  <Input
                    placeholder="Contoh: Diskon 20% Paket Ganti Oli + Filter Gratis!"
                    value={f.promo_title}
                    onChange={(e) => setF({ ...f, promo_title: e.target.value })}
                    className="text-xs bg-background font-semibold"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <Label className="block font-bold text-xs">
                      Detail Isi Promo (Syarat, Ketentuan & Masa Berlaku)
                    </Label>
                    <span className="text-[11px] text-muted-foreground">
                      {f.promo_text.length} karakter
                    </span>
                  </div>
                  <Textarea
                    rows={3}
                    placeholder="Rincian ketentuan promo, jenis mobil yang berlaku, atau garansi pengerjaan..."
                    value={f.promo_text}
                    onChange={(e) => setF({ ...f, promo_text: e.target.value })}
                    className="text-xs bg-background leading-relaxed"
                  />

                  {/* Quick Helper Chips Masa Berlaku */}
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-muted-foreground font-medium flex items-center gap-1">
                      <Clock className="h-3 w-3" /> Tambah Batas Waktu:
                    </span>
                    {PROMO_VALIDITY_CHIPS.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => handleAddValidity(chip)}
                        className="rounded-md border border-border/70 bg-muted/30 px-2 py-0.5 text-[10px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                      >
                        + {chip}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Live Preview Spotlight Banner 1:1 Persis Halaman Publik */}
              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="flex items-center gap-1.5 text-foreground font-bold">
                    <Eye className="h-3.5 w-3.5 text-signal" /> Pratinjau Tampilan Spotlight Promo
                    di Halaman Publik
                  </span>
                  <span className="flex items-center gap-1.5 text-[11px] text-emerald-600 dark:text-emerald-400 font-bold">
                    <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                    Tampilan Real-Time
                  </span>
                </div>

                <div className="overflow-hidden rounded-2xl border border-signal/40 bg-gradient-to-r from-signal/15 via-signal/10 to-card p-5 sm:p-6 shadow-card">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="space-y-2 min-w-0 flex-1">
                      <div className="inline-flex items-center gap-1.5 rounded-full bg-signal px-3 py-0.5 text-[11px] font-black uppercase tracking-wider text-signal-foreground shadow-2xs">
                        <Tag className="h-3 w-3" /> Promo Spesial Hari Ini
                      </div>
                      <h3 className="font-display text-xl font-black text-foreground sm:text-2xl break-words">
                        {f.promo_title.trim() || "Judul Promo Spesial Bengkel Anda"}
                      </h3>
                      <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed whitespace-pre-line">
                        {f.promo_text.trim() ||
                          "Detail syarat dan ketentuan penawaran promo akan tampil secara rapi di sini..."}
                      </p>
                    </div>

                    <div className="shrink-0 self-start sm:self-center">
                      <div className="inline-flex items-center gap-1.5 rounded-xl bg-signal px-4 py-2 text-xs font-bold text-signal-foreground shadow-md opacity-90 cursor-default select-none">
                        <MessageCircle className="h-4 w-4" /> Klaim Promo via WhatsApp
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Simulasi Pesan Masuk WhatsApp */}
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                    <MessageCircle className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    Simulasi Pesan yang Akan Diterima di WhatsApp Anda
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyWaSimulation}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
                    title="Salin contoh teks pesan"
                  >
                    {copiedWaMessage ? (
                      <>
                        <Check className="h-3 w-3" /> Tersalin!
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" /> Salin Pesan
                      </>
                    )}
                  </button>
                </div>
                <div className="rounded-lg border border-emerald-500/20 bg-background p-3 text-xs text-foreground/90 font-mono leading-relaxed shadow-2xs">
                  "{simulatedWaText}"
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Saat pengunjung mengklik tombol <em>Klaim Promo via WhatsApp</em> di halaman
                  publik bengkel, sistem akan otomatis membuka WhatsApp dengan draf pesan di atas.
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Kartu 5: Cerita & Narasi Profil Bengkel */}
      <section className="rounded-2xl border border-border bg-card p-6 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b pb-4">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl bg-primary/10 p-2.5 text-primary">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-foreground">Cerita & Narasi Profil Bengkel</h2>
              <p className="text-xs text-muted-foreground">
                Bangun kepercayaan calon pelanggan dengan cerita sejarah, spesialisasi keahlian
                mekanik, dan fasilitas bengkel.
              </p>
            </div>
          </div>

          {/* Tombol Buka/Tutup Tips Menulis */}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowWritingTips(!showWritingTips)}
            className="gap-1.5 text-xs font-bold h-8 self-start sm:self-auto border-signal/40 text-foreground hover:bg-signal/5"
          >
            <Sparkles className="h-3.5 w-3.5 text-signal" />
            {showWritingTips ? "Tutup Panduan Menulis" : "Lihat Panduan Menulis"}
            {showWritingTips ? (
              <ChevronUp className="h-3.5 w-3.5 ml-0.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 ml-0.5" />
            )}
          </Button>
        </div>

        {/* Collapsible Writing Tips Card */}
        {showWritingTips && (
          <div className="rounded-xl border border-signal/25 bg-signal/5 p-4 space-y-3 animate-in fade-in-50 duration-200">
            <div className="flex items-center gap-1.5 font-bold text-xs text-foreground">
              <Sparkles className="h-4 w-4 text-signal" /> Tips Menulis Cerita Profil yang Memikat
              Pelanggan
            </div>
            <div className="grid gap-2.5 sm:grid-cols-3">
              {WRITING_TIPS.map((tip, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-border/70 bg-card p-3 space-y-1 shadow-2xs"
                >
                  <h4 className="text-xs font-bold text-primary">{tip.title}</h4>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">{tip.desc}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Template Bantuan Penulisan 1-Klik */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label className="font-bold text-xs flex items-center gap-1.5 text-foreground">
              <Sparkles className="h-3.5 w-3.5 text-signal" /> Template Bantuan Penulisan (1-Klik
              Isi Draf)
            </Label>
            <span className="text-[11px] text-muted-foreground">
              Pilih template terstruktur untuk memulai tulisan tanpa bingung
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {STORY_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => handleSelectTemplate(tpl)}
                className="group flex flex-col justify-between text-left rounded-xl border border-border bg-card p-4 transition-all hover:border-primary hover:shadow-card hover:bg-muted/10 focus-visible:ring-2 focus-visible:ring-primary"
              >
                <div className="space-y-2">
                  <span className="inline-block rounded-md bg-primary/10 px-2 py-0.5 text-[10px] font-black uppercase text-primary tracking-wider">
                    {tpl.badge}
                  </span>
                  <h4 className="text-xs font-bold text-foreground group-hover:text-primary transition-colors">
                    {tpl.title}
                  </h4>
                  <p className="text-[11px] text-muted-foreground leading-relaxed line-clamp-2">
                    {tpl.desc}
                  </p>
                </div>
                <div className="mt-4 flex items-center gap-1 text-[11px] font-bold text-primary">
                  <span>Gunakan Draf Ini</span>
                  <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Markdown Editor Cerita Bengkel */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="font-bold text-sm text-foreground flex items-center gap-1.5">
              <FileText className="h-4 w-4 text-primary" /> Artikel Profil & Cerita Bengkel
            </Label>
            <span className="text-[11px] text-muted-foreground font-mono">
              {f.profile_article.length} karakter ·{" "}
              {f.profile_article.trim() ? f.profile_article.trim().split(/\s+/).length : 0} kata
            </span>
          </div>

          <MarkdownEditor
            value={f.profile_article}
            onChange={(val) => setF({ ...f, profile_article: val })}
            placeholder="Ceritakan sejarah berdirinya bengkel, pengalaman para teknisi, spesialisasi mobil, dan komitmen layanan untuk pelanggan..."
            rows={10}
          />
          <p className="text-[11px] text-muted-foreground">
            Mendukung pemformatan Markdown lengkap: judul bab, daftar poin, kutipan, dan video
            YouTube. Gunakan tab <strong>Pratinjau</strong> di atas untuk melihat tampilan publik
            secara instan.
          </p>
        </div>

        {/* Profil Organisasi PPBMR */}
        <div className="rounded-xl border border-border/80 bg-muted/20 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <Label className="font-bold text-xs text-foreground flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-primary" /> Profil Keanggotaan & Sertifikasi
              PPBMR
            </Label>
            <span className="rounded bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
              Standar Paguyuban
            </span>
          </div>
          <Textarea
            rows={2}
            placeholder="Catatan keanggotaan PPBMR (misal: Anggota Wilayah Malang Barat, mekanik bersertifikasi uji emisi)..."
            value={f.organization_profile}
            onChange={(e) => setF({ ...f, organization_profile: e.target.value })}
            className="text-xs bg-background"
          />
          <p className="text-[11px] text-muted-foreground">
            Informasi keanggotaan resmi PPBMR akan ditampilkan sebagai bukti kredibilitas bengkel
            Anda bagi pelanggan paguyuban.
          </p>
        </div>
      </section>

      {/* AlertDialog Konfirmasi Penerapan Template Cerita */}
      <AlertDialog open={isTemplateDialogOpen} onOpenChange={setIsTemplateDialogOpen}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-foreground font-black text-base">
              <Sparkles className="h-5 w-5 text-signal" />
              Terapkan Template Tulisan?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-muted-foreground leading-relaxed">
              Editor cerita bengkel saat ini sudah terisi teks. Apakah Anda ingin mengganti seluruh
              teks draf lama dengan template <strong>"{pendingTemplate?.title}"</strong>, atau
              menyisipkannya di bawah teks yang ada?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2 pt-2">
            <AlertDialogCancel
              onClick={() => {
                setIsTemplateDialogOpen(false);
                setPendingTemplate(null);
              }}
              className="text-xs"
            >
              Batal
            </AlertDialogCancel>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleApplyPendingTemplate("append")}
              className="text-xs font-bold border-primary/40 text-primary hover:bg-primary/5"
            >
              Sisipkan di Bawah
            </Button>
            <Button
              type="button"
              variant="signal"
              onClick={() => handleApplyPendingTemplate("replace")}
              className="text-xs font-bold"
            >
              Ganti Seluruh Teks
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Sticky Bottom Action Bar */}
      <div className="sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card/95 p-3.5 shadow-card backdrop-blur-md">
        <div className="flex items-center gap-2">
          <div className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-xs font-bold text-foreground">
            {isSaving ? "Menyimpan perubahan profil…" : "Perubahan belum disimpan ke server"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {w.slug && (
            <Button asChild size="sm" variant="outline" className="gap-1.5 text-xs font-bold h-9">
              <Link to="/bengkel/$slug" params={{ slug: w.slug }} target="_blank">
                <Eye className="h-3.5 w-3.5" /> Lihat Halaman Publik
              </Link>
            </Button>
          )}
          <Button
            size="sm"
            variant="signal"
            disabled={isSaving}
            onClick={() => void save()}
            className="gap-1.5 text-xs font-bold px-5 h-9 shadow-xs"
          >
            <CheckCircle2 className="h-4 w-4" />
            {isSaving ? "Menyimpan…" : "Simpan Profil Bengkel"}
          </Button>
        </div>
      </div>
    </div>
  );
}

interface ArticleSectionProps {
  w: Tables<"workshops">;
  uid: string;
  sub: "list" | "write";
  onSubChange: (sub: "list" | "write") => void;
}

type ArticleItem = Tables<"articles"> & {
  article_categories?: { name: string } | null;
};

function ArticleSection({ w, uid, sub, onSubChange }: ArticleSectionProps) {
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

  const { data: list = [], isLoading } = useQuery<ArticleItem[]>({
    queryKey: ["my-articles", w.id],
    queryFn: async () =>
      (
        await supabase
          .from("articles")
          .select("*,article_categories(name)")
          .eq("workshop_id", w.id)
          .order("created_at", { ascending: false })
      ).data ?? [],
  });

  const [filterStatus, setFilterStatus] = useState<
    "all" | "draft" | "pending" | "published" | "rejected"
  >("all");
  const [editingArticle, setEditingArticle] = useState<Tables<"articles"> | null>(null);
  const [articleToDelete, setArticleToDelete] = useState<Tables<"articles"> | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [content, setContent] = useState("");
  const [cover, setCover] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  function startEdit(a: Tables<"articles">) {
    setEditingArticle(a);
    setTitle(a.title);
    setCategoryId(a.category_id ?? "");
    setTags(a.tags ?? []);
    setContent(a.content);
    setCover(a.cover_url ?? "");
    onSubChange("write");
  }

  function cancelEdit() {
    setEditingArticle(null);
    setTitle("");
    setCategoryId("");
    setTags([]);
    setContent("");
    setCover("");
    onSubChange("list");
  }

  function startNewArticle() {
    setEditingArticle(null);
    setTitle("");
    setCategoryId("");
    setTags([]);
    setContent("");
    setCover("");
    onSubChange("write");
  }

  async function submitArticle(targetStatus: "draft" | "pending") {
    if (!title.trim()) {
      toast.error("Judul artikel tidak boleh kosong");
      return;
    }
    if (!categoryId) {
      toast.error("Harap pilih Kategori Utama artikel");
      return;
    }
    if (!content.trim()) {
      toast.error("Isi konten artikel tidak boleh kosong");
      return;
    }

    setIsSubmitting(true);
    if (editingArticle) {
      const { error } = await supabase
        .from("articles")
        .update({
          title: title.trim(),
          category_id: categoryId,
          tags,
          content,
          cover_url: cover || null,
          status: targetStatus,
        })
        .eq("id", editingArticle.id);

      setIsSubmitting(false);
      if (error) {
        toast.error(error.message);
        return;
      }

      toast.success(
        targetStatus === "draft"
          ? "Draf artikel berhasil diperbarui!"
          : "Artikel berhasil diperbarui dan diajukan ke admin!",
      );
    } else {
      const { error } = await supabase.from("articles").insert({
        workshop_id: w.id,
        author_id: uid,
        title: title.trim(),
        category_id: categoryId,
        tags,
        content,
        cover_url: cover || null,
        status: targetStatus,
      });

      setIsSubmitting(false);
      if (error) {
        toast.error(error.message);
        return;
      }

      toast.success(
        targetStatus === "draft"
          ? "Draf artikel berhasil disimpan!"
          : "Artikel berhasil dikirim! Menunggu peninjauan admin.",
      );
    }

    cancelEdit();
    qc.invalidateQueries({ queryKey: ["my-articles", w.id] });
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
    qc.invalidateQueries({ queryKey: ["my-articles", w.id] });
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
    <div className="space-y-6">
      {/* Sub-Tabs Switcher & Action Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b pb-4">
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant={sub === "list" ? "default" : "outline"}
            onClick={() => onSubChange("list")}
            className="rounded-xl font-bold"
          >
            Artikel Saya ({list.length})
          </Button>
          <Button
            size="sm"
            variant={sub === "write" && !editingArticle ? "default" : "outline"}
            onClick={startNewArticle}
            className="rounded-xl font-bold gap-1.5"
          >
            <Plus className="h-4 w-4" /> Tulis Artikel Baru
          </Button>
        </div>

        {sub === "write" && (
          <Button
            variant="ghost"
            size="sm"
            onClick={cancelEdit}
            className="text-xs text-muted-foreground hover:text-foreground self-start"
          >
            <ArrowLeft className="mr-1.5 h-3.5 w-3.5" /> Kembali ke Daftar Artikel
          </Button>
        )}
      </div>

      {/* Sub-View 1: Daftar Artikel Saya */}
      {sub === "list" && (
        <div className="space-y-4">
          {/* Status Filter Chips */}
          {list.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pb-1">
              {(
                [
                  { id: "all", label: "Semua", count: counts.all },
                  { id: "draft", label: "Draf", count: counts.draft },
                  { id: "pending", label: "Menunggu Review", count: counts.pending },
                  { id: "published", label: "Terbit", count: counts.published },
                  { id: "rejected", label: "Ditolak", count: counts.rejected },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilterStatus(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition-all ${
                    filterStatus === item.id
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <span>{item.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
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

          {isLoading && <p className="text-sm text-muted-foreground py-6">Memuat artikel…</p>}

          {!isLoading && list.length === 0 && (
            <div className="rounded-3xl border border-dashed border-border bg-card p-12 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <BookOpen className="h-7 w-7" />
              </div>
              <h3 className="mt-4 text-lg font-bold text-foreground">Belum Ada Artikel</h3>
              <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
                Bagikan tips perawatan mobil, info promo bengkel, atau kabar terkini untuk dibaca
                oleh ribuan pemilik mobil di Malang Raya.
              </p>
              <Button variant="signal" onClick={startNewArticle} className="mt-5 font-bold gap-1.5">
                <Plus className="h-4 w-4" /> Tulis Artikel Pertama
              </Button>
            </div>
          )}

          {!isLoading && list.length > 0 && filteredList.length === 0 && (
            <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center text-muted-foreground text-sm">
              Tidak ada artikel dengan status &quot;{STATUS[filterStatus]?.label ?? filterStatus}
              &quot;.
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            {filteredList.map((a) => {
              const statusCfg = STATUS[a.status] ?? DEFAULT_STATUS;
              const canDelete = a.status === "draft" || a.status === "rejected";
              return (
                <div
                  key={a.id}
                  className="flex flex-col justify-between rounded-2xl border border-border bg-card p-5 shadow-xs transition-shadow hover:shadow-card space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold ${statusCfg.className}`}
                      >
                        {statusCfg.label}
                        {a.status === "published"
                          ? ` · ${a.visibility === "public" ? "Semua" : "Anggota"}`
                          : ""}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        {new Date(a.created_at).toLocaleDateString("id-ID", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </span>
                    </div>

                    {a.cover_url && (
                      <div className="h-32 w-full overflow-hidden rounded-xl border border-border/50 bg-muted/20">
                        <img
                          src={a.cover_url}
                          alt=""
                          className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
                        />
                      </div>
                    )}

                    <div>
                      <h3 className="font-extrabold text-base leading-snug line-clamp-2">
                        {a.title}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-xs text-muted-foreground leading-relaxed">
                        {a.content}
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
                      <div className="flex items-start gap-2 rounded-xl bg-muted/50 p-2.5 text-xs text-muted-foreground border border-border/60">
                        <AlertCircle className="h-4 w-4 text-signal shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold text-foreground">Catatan Admin:</span>{" "}
                          {a.admin_note}
                        </div>
                      </div>
                    )}

                    {/* Card Actions: Edit & Delete */}
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/60">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => startEdit(a)}
                        className="gap-1.5 text-xs font-bold h-8"
                      >
                        <Edit3 className="h-3.5 w-3.5 text-primary" /> Edit
                      </Button>

                      {canDelete ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setArticleToDelete(a)}
                          className="gap-1.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive h-8"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Hapus
                        </Button>
                      ) : (
                        <span
                          className="inline-flex items-center gap-1 text-[11px] text-muted-foreground/75"
                          title="Artikel yang sedang direview atau sudah terbit tidak dapat dihapus sepihak. Hubungi admin untuk penghapusan."
                        >
                          <Info className="h-3 w-3" /> Hubungi admin untuk hapus
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Sub-View 2: Form Editor (Tulis Baru / Edit Mode) */}
      {sub === "write" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitArticle("pending");
          }}
          className="space-y-6 rounded-3xl border border-border bg-card p-6 shadow-xs sm:p-8"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b pb-4">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-black text-primary">
                  {editingArticle ? "Edit Artikel" : "Tulis Artikel Baru"}
                </h2>
                {editingArticle && (
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                      (STATUS[editingArticle.status] ?? DEFAULT_STATUS).className
                    }`}
                  >
                    {(STATUS[editingArticle.status] ?? DEFAULT_STATUS).label}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {editingArticle
                  ? "Perbarui draf atau ajukan ulang perubahan artikel ke admin."
                  : "Artikel akan ditinjau oleh Admin PPBMR sebelum diterbitkan ke publik atau khusus anggota."}
              </p>
            </div>

            {editingArticle && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={cancelEdit}
                className="text-xs self-start"
              >
                Batal Edit
              </Button>
            )}
          </div>

          <div className="space-y-4">
            <div>
              <Label className="mb-1.5 block">Judul Artikel</Label>
              <Input
                required
                placeholder="Contoh: Tips Merawat Sistem AC Mobil Agar Tetap Dingin Maksimal"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="text-base"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label className="mb-1.5 block">Kategori Utama</Label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  required
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  <option value="">Pilih Kategori...</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <Label className="mb-1.5 block">Tags Terkait (Maksimal 10 tag)</Label>
                <TagInput value={tags} onChange={setTags} placeholder="Ketik tag, tekan Enter..." />
              </div>
            </div>

            <div>
              <Label className="mb-1.5 block">Gambar Sampul / Banner (Opsional)</Label>
              <ImageUploader value={cover} onChange={setCover} userId={uid} />
            </div>

            <div>
              <Label className="mb-1.5 block">Isi Konten Artikel</Label>
              <MarkdownEditor
                value={content}
                onChange={setContent}
                required
                rows={12}
                placeholder="Tulis artikel lengkap menggunakan toolbar pemformatan tebal, miring, heading, YouTube, atau daftar poin di atas..."
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t">
            <Button type="button" variant="outline" onClick={cancelEdit} disabled={isSubmitting}>
              Batal
            </Button>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={isSubmitting}
                onClick={() => void submitArticle("draft")}
                className="font-bold border-border"
              >
                {isSubmitting ? "Menyimpan…" : "Simpan sebagai Draf"}
              </Button>
              <Button
                type="button"
                variant="signal"
                disabled={isSubmitting}
                onClick={() => void submitArticle("pending")}
                className="font-bold px-6"
              >
                {isSubmitting
                  ? "Mengirim ke Admin…"
                  : editingArticle
                    ? "Perbarui & Ajukan ke Admin"
                    : "Kirim Artikel ke Admin"}
              </Button>
            </div>
          </div>
        </form>
      )}

      {/* Delete Confirmation Alert Dialog */}
      <AlertDialog
        open={!!articleToDelete}
        onOpenChange={(open) => !open && setArticleToDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Artikel Ini?</AlertDialogTitle>
            <AlertDialogDescription>
              Artikel &quot;{articleToDelete?.title}&quot; akan dihapus secara permanen beserta
              berkas sampulnya. Tindakan ini tidak dapat dibatalkan.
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
              {isDeleting ? "Menghapus…" : "Ya, Hapus Permanen"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
