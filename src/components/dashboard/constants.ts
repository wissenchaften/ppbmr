import type { Tables } from "@/integrations/supabase/types";

export type DashboardSection =
  "overview" | "identity" | "services" | "promo" | "story" | "articles" | "account";

export type ProfileSection = "identity" | "services" | "promo" | "story";

export const PROFILE_SECTIONS: readonly ProfileSection[] = [
  "identity",
  "services",
  "promo",
  "story",
];

export const AREAS = [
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

export const POPULAR_SERVICES = [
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

export const POPULAR_BENEFITS = [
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

export const HOURS_PRESETS = [
  "Senin - Sabtu: 08.00 - 17.00",
  "Setiap Hari: 08.00 - 17.00",
  "Senin - Jumat: 08.00 - 16.00, Sabtu: 08.00 - 14.00",
  "24 Jam (Layanan Panggilan Darurat)",
];

export const PROMO_PRESETS = [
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
    text: "Kabin lebih sejuk, segar, dan bebas bau. Diskon 25% pengerjaan pembersihan blower evaporator dan pengisian freon.",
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

export const PROMO_VALIDITY_CHIPS = [
  "Berlaku s/d akhir bulan ini",
  "Khusus booking hari kerja (Senin - Kamis)",
  "Hanya untuk 10 pelanggan pertama / hari",
  "Berlaku selama kuota promo tersedia",
];

export const STORY_TEMPLATES = [
  {
    id: "sejarah-dedikasi",
    badge: "Sejarah & Nilai",
    title: "Sejarah & Dedikasi Layanan Bengkel",
    desc: "Ceritakan asal-usul bengkel, integritas pengerjaan, dan kejujuran estimasi biaya.",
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
    desc: "Sorot alat scanner OBD-II, keahlian kelistrikan/injeksi, overhoul, dan merek mobil yang ditangani.",
    content: `## Spesialisasi & Kapabilitas Teknis
Bengkel kami diperkuat oleh tim mekanik berpengalaman yang menguasai berbagai sistem kendaraan modern:
- **Sistem Injeksi & Kelistrikan:** Diagnostik scanner OBD-II, reset ECU, kalibrasi sensor, dan penanganan kelistrikan bodi.
- **Mesin & Transmisi:** Perawatan berkala, tune up komprehensif, overhoul mesin bensin & diesel, serta servis transmisi matic/manual.
- **Kaki-Kaki & Sistem Rem:** Pengecekan suspensi, bushing arm, rack steer, dan perawatan sistem rem ABS.
- **AC & Sistem Pendingin Mobil:** Flushing oli kompresor otomatis, kuras freon komputerisasi, dan pembersihan evaporator tanpa bongkar dashboard.

## Merek & Tipe Mobil yang Kami Layani
Kami melayani perawatan berkala untuk kendaraan pabrikan Jepang, Korea, Eropa, maupun Amerika, mulai dari transmisi manual hingga matic CVT/AT modern.`,
  },
  {
    id: "fasilitas-garansi",
    badge: "Fasilitas & Garansi",
    title: "Fasilitas Bengkel & Garansi Pengerjaan",
    desc: "Tampilkan kenyamanan ruang tunggu AC, transparansi area kerja, dan kepastian garansi servis.",
    content: `## Fasilitas Ruang Tunggu & Area Kerja
Kenyamanan Anda selama proses perbaikan mobil adalah prioritas kami. Nikmati berbagai fasilitas yang tersedia:
- **Ruang Tunggu Ber-AC:** Tempat duduk nyaman, akses Wi-Fi, charging station, serta sajian kopi dan teh gratis.
- **Transparansi Area Pit:** Kaca pandang transparan ke area pengerjaan servis sehingga Anda dapat melihat langsung proses kerja teknisi.
- **Peralatan Modern & Terkalibrasi:** Hydraulic car lift resmi, computerized wheel balancer, dan battery tester digital untuk akurasi pengecekan.

## Jaminan Garansi Layanan Servis
Setiap pekerjaan servis berkala dan penggantian suku cadang di bengkel kami dilindungi oleh garansi pengerjaan. Jika timbul keluhan setelah servis, silakan kembali dan tim kami siap melakukan pengecekan ulang tanpa biaya tambahan.`,
  },
];

export const WRITING_TIPS = [
  {
    title: "1. Ceritakan Pengalaman & Kejujuran",
    desc: "Pelanggan memilih bengkel karena rasa percaya. Ceritakan berapa lama bengkel berdiri dan komitmen kejujuran dalam estimasi biaya.",
  },
  {
    title: "2. Jelaskan Alat Diagnostik Bengkel",
    desc: "Sebutkan jika bengkel memiliki car lift, scanner ECU OBD-II, atau mesin kuras oli matic agar calon pelanggan merasa mobilnya ditangani dengan tepat.",
  },
  {
    title: "3. Tampilkan Jaminan & Kenyamanan",
    desc: "Sebutkan garansi servis yang diberikan dan fasilitas ruang tunggu AC atau Wi-Fi agar pelanggan tenang saat menunggu mobil dikerjakan.",
  },
];

export const DEFAULT_ARTICLE_STATUS = {
  label: "Menunggu Review",
  className: "bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/30",
} as const;

export const ARTICLE_STATUS: Record<string, { label: string; className: string }> = {
  draft: {
    label: "Draf",
    className: "bg-muted text-foreground border-border",
  },
  pending: DEFAULT_ARTICLE_STATUS,
  published: {
    label: "Terbit",
    className: "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-emerald-500/30",
  },
  rejected: {
    label: "Perlu Revisi",
    className: "bg-destructive/10 text-destructive border-destructive/30",
  },
};

export interface WorkshopFormState {
  name: string;
  address: string;
  area: string;
  services: string[];
  maps_url: string;
  logo_url: string;
  organization_profile: string;
  description: string;
  benefits: string[];
  phone: string;
  hours: string;
  website: string;
  instagram: string;
  facebook: string;
  youtube: string;
  tiktok: string;
  whatsapp: string;
  profile_article: string;
  promo_title: string;
  promo_text: string;
}

export function workshopToFormState(w: Tables<"workshops">): WorkshopFormState {
  return {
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
  };
}

function sameStringArray(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((v, i) => v === b[i]);
}

/** Memeriksa apakah form profil memiliki perubahan yang belum disimpan ke server. */
export function isWorkshopFormDirty(
  f: WorkshopFormState,
  isPromoActive: boolean,
  w: Tables<"workshops">,
): boolean {
  const initial = workshopToFormState(w);
  const initialPromoActive = Boolean(w.promo_title || w.promo_text);

  if (isPromoActive !== initialPromoActive) return true;
  if (isPromoActive) {
    if (
      f.promo_title.trim() !== initial.promo_title.trim() ||
      f.promo_text.trim() !== initial.promo_text.trim()
    ) {
      return true;
    }
  }

  return (
    f.name.trim() !== initial.name.trim() ||
    f.address.trim() !== initial.address.trim() ||
    f.area !== initial.area ||
    f.maps_url.trim() !== initial.maps_url.trim() ||
    f.logo_url !== initial.logo_url ||
    f.organization_profile.trim() !== initial.organization_profile.trim() ||
    f.description.trim() !== initial.description.trim() ||
    f.phone.trim() !== initial.phone.trim() ||
    f.hours.trim() !== initial.hours.trim() ||
    f.website.trim() !== initial.website.trim() ||
    f.instagram.trim() !== initial.instagram.trim() ||
    f.facebook.trim() !== initial.facebook.trim() ||
    f.youtube.trim() !== initial.youtube.trim() ||
    f.tiktok.trim() !== initial.tiktok.trim() ||
    getPhoneDisplay(f.whatsapp).trim() !== getPhoneDisplay(initial.whatsapp).trim() ||
    f.profile_article.trim() !== initial.profile_article.trim() ||
    !sameStringArray(f.services, initial.services) ||
    !sameStringArray(f.benefits, initial.benefits)
  );
}

export interface CompletionItem {
  label: string;
  done: boolean;
  section: ProfileSection;
}

/** Menghitung status kelengkapan profil beserta bagian form tujuannya. */
export function getProfileCompletion(
  f: WorkshopFormState,
  hasCoords: boolean,
): {
  percentage: number;
  completed: number;
  total: number;
  items: CompletionItem[];
  missing: CompletionItem[];
} {
  const items: CompletionItem[] = [
    { label: "Nama Bengkel", done: Boolean(f.name.trim()), section: "identity" },
    { label: "Alamat Lengkap", done: Boolean(f.address.trim()), section: "identity" },
    { label: "Logo Bengkel", done: Boolean(f.logo_url), section: "identity" },
    { label: "Titik Lokasi Maps", done: hasCoords, section: "identity" },
    { label: "Layanan Unggulan", done: f.services.length > 0, section: "services" },
    { label: "Nomor WhatsApp", done: Boolean(f.whatsapp.trim()), section: "services" },
    { label: "Jam Operasional", done: Boolean(f.hours.trim()), section: "services" },
    { label: "Slogan Singkat", done: Boolean(f.description.trim()), section: "story" },
  ];

  const completed = items.filter((c) => c.done).length;
  const percentage = Math.round((completed / items.length) * 100);
  const missing = items.filter((c) => !c.done);

  return { percentage, completed, total: items.length, items, missing };
}

export function cleanPhoneToWhatsapp(val: string): string {
  const raw = val.trim();
  if (!raw) return "";
  if (raw.startsWith("https://wa.me/")) return raw;
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("62")) return `https://wa.me/${digits}`;
  if (digits.startsWith("0")) return `https://wa.me/62${digits.slice(1)}`;
  return `https://wa.me/${digits}`;
}

export function getPhoneDisplay(waUrl: string): string {
  if (!waUrl) return "";
  if (waUrl.startsWith("https://wa.me/")) {
    const num = waUrl.replace("https://wa.me/", "");
    if (num.startsWith("62")) return "0" + num.slice(2);
    return num;
  }
  return waUrl;
}

export function normalizeInstagram(val: string): string {
  const t = val.trim();
  if (!t) return "";
  const match = t.match(/(?:instagram\.com\/)?@?([a-zA-Z0-9._]+)/);
  return match ? `https://instagram.com/${match[1]}` : t;
}

export function getInstagramHandle(val: string): string {
  if (!val) return "";
  return val.replace(/^https?:\/\/(?:www\.)?instagram\.com\//, "").replace(/^@/, "");
}

export function normalizeTikTok(val: string): string {
  const t = val.trim();
  if (!t) return "";
  const match = t.match(/(?:tiktok\.com\/)?@?([a-zA-Z0-9._]+)/);
  return match ? `https://tiktok.com/@${match[1]}` : t;
}

export function getTikTokHandle(val: string): string {
  if (!val) return "";
  return val.replace(/^https?:\/\/(?:www\.)?tiktok\.com\/@?/, "").replace(/^@/, "");
}

export function normalizeYouTube(val: string): string {
  const t = val.trim();
  if (!t) return "";
  if (t.startsWith("http://") || t.startsWith("https://")) return t;
  return `https://youtube.com/@${t.replace(/^@/, "")}`;
}

export function getYouTubeHandle(val: string): string {
  if (!val) return "";
  return val.replace(/^https?:\/\/(?:www\.)?youtube\.com\/@?/, "").replace(/^@/, "");
}

export function normalizeFacebook(val: string): string {
  const t = val.trim();
  if (!t) return "";
  if (t.startsWith("http://") || t.startsWith("https://")) return t;
  return `https://facebook.com/${t}`;
}

export function getFacebookHandle(val: string): string {
  if (!val) return "";
  return val.replace(/^https?:\/\/(?:www\.)?facebook\.com\//, "");
}

export function normalizeWebsite(val: string): string {
  const t = val.trim();
  if (!t) return "";
  if (t.startsWith("http://") || t.startsWith("https://")) return t;
  return `https://${t}`;
}
