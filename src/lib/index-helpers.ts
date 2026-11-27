/**
 * Helper functions for the main workshop directory / home page (/index.tsx).
 */

/**
 * Normalizes a phone or WhatsApp string to Indonesian international digits (62...).
 */
export function normalizeWhatsAppDigits(phoneOrWa: string | null | undefined): string | null {
  if (!phoneOrWa) return null;
  const digits = phoneOrWa.trim().replace(/\D/g, "");
  if (!digits) return null;
  return digits.startsWith("62")
    ? digits
    : digits.startsWith("0")
      ? `62${digits.slice(1)}`
      : digits;
}

/**
 * Normalizes phone or WhatsApp string to a direct WhatsApp API URL with a polite inquiry message.
 */
export function buildWhatsAppUrl(
  phoneOrWa: string | null | undefined,
  workshopName: string = "Bengkel",
  customMessage?: string,
): string | null {
  const fullNumber = normalizeWhatsAppDigits(phoneOrWa);
  if (!fullNumber) return null;
  const message = encodeURIComponent(
    customMessage?.trim() ||
      `Halo ${workshopName}, saya melihat informasi bengkel Anda di portal PPBMR Malang Raya. Saya ingin konsultasi / servis kendaraan.`,
  );
  return `https://wa.me/${fullNumber}?text=${message}`;
}

export interface ConsultationWhatsAppPayload {
  service?: string | undefined;
  vehicle?: string | undefined;
  complaint?: string | undefined;
  schedule?: string | undefined;
  sender?: string | undefined;
}

/**
 * Builds a structured WhatsApp consultation/booking URL for a specific workshop and service.
 */
export function buildConsultationWhatsAppUrl(
  phoneOrWa: string | null | undefined,
  workshopName: string,
  payload: ConsultationWhatsAppPayload,
): string | null {
  const lines = [
    `Halo ${workshopName}, saya menemukan profil bengkel Anda di portal PPBMR Malang Raya dan ingin konsultasi / booking servis:`,
  ];
  if (payload.sender?.trim()) {
    lines.push(`- Pengirim: ${payload.sender.trim()}`);
  }
  if (payload.service?.trim()) {
    lines.push(`- Layanan: ${payload.service.trim()}`);
  }
  if (payload.vehicle?.trim()) {
    lines.push(`- Kendaraan: ${payload.vehicle.trim()}`);
  }
  if (payload.complaint?.trim()) {
    lines.push(`- Keluhan: ${payload.complaint.trim()}`);
  }
  if (payload.schedule?.trim()) {
    lines.push(`- Rencana datang: ${payload.schedule.trim()}`);
  }
  lines.push("Mohon info estimasi dan ketersediaan jadwal. Terima kasih.");
  return buildWhatsAppUrl(phoneOrWa, workshopName, lines.join("\n"));
}

export interface WorkshopOpenStatus {
  isOpen: boolean;
  is24Hours: boolean;
  label: string;
}

const DAY_NAME_TO_INDEX: Record<string, number> = {
  minggu: 0,
  ahad: 0,
  senin: 1,
  selasa: 2,
  rabu: 3,
  kamis: 4,
  jumat: 5,
  "jum'at": 5,
  sabtu: 6,
};

const WEEKDAY_SHORT_TO_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

function getJakartaDayAndMinutes(now: Date): { dayIndex: number; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const weekdayStr = parts.find((p) => p.type === "weekday")?.value ?? "Mon";
  const hourVal = Number(parts.find((p) => p.type === "hour")?.value ?? "0") % 24;
  const minuteVal = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  return {
    dayIndex: WEEKDAY_SHORT_TO_INDEX[weekdayStr] ?? 1,
    minutes: hourVal * 60 + minuteVal,
  };
}

function expandDayRange(startDay: number, endDay: number): number[] {
  const days: number[] = [];
  let cursor = startDay;
  for (let i = 0; i < 7; i++) {
    days.push(cursor);
    if (cursor === endDay) break;
    cursor = (cursor + 1) % 7;
  }
  return days;
}

function parseDaySegment(dayText: string): number[] | null {
  const normalized = dayText.toLowerCase().trim();
  if (!normalized) return null;
  if (normalized.includes("setiap hari") || normalized.includes("tiap hari")) {
    return [0, 1, 2, 3, 4, 5, 6];
  }
  const rangeMatch = normalized.match(
    /(minggu|ahad|senin|selasa|rabu|kamis|jumat|jum'at|sabtu)\s*(?:-|–|s\/d|sampai)\s*(minggu|ahad|senin|selasa|rabu|kamis|jumat|jum'at|sabtu)/,
  );
  if (rangeMatch && rangeMatch[1] && rangeMatch[2]) {
    const start = DAY_NAME_TO_INDEX[rangeMatch[1]];
    const end = DAY_NAME_TO_INDEX[rangeMatch[2]];
    if (start !== undefined && end !== undefined) {
      return expandDayRange(start, end);
    }
  }
  const singleMatches = normalized.match(
    /\b(minggu|ahad|senin|selasa|rabu|kamis|jumat|jum'at|sabtu)\b/g,
  );
  if (singleMatches && singleMatches.length > 0) {
    return Array.from(
      new Set(
        singleMatches.map((d) => DAY_NAME_TO_INDEX[d]).filter((d): d is number => d !== undefined),
      ),
    );
  }
  return null;
}

/**
 * Parses structured Indonesian operating hours (Asia/Jakarta) into factual open/closed status.
 * Returns null when the text format has no day specification or cannot be parsed reliably.
 */
export function parseWorkshopOpenStatus(
  hours: string | null | undefined,
  now: Date = new Date(),
): WorkshopOpenStatus | null {
  const raw = hours?.trim();
  if (!raw) return null;

  if (/\b24\s*jam\b/i.test(raw)) {
    return { isOpen: true, is24Hours: true, label: "Buka 24 Jam" };
  }

  const segments = raw
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const parsedRules: { days: number[]; startMin: number; endMin: number }[] = [];

  for (const segment of segments) {
    const timeMatch = segment.match(
      /(\d{1,2})[.:](\d{2})\s*(?:-|–|s\/d|sampai)\s*(\d{1,2})[.:](\d{2})/i,
    );
    if (!timeMatch) continue;

    const days = parseDaySegment(segment.slice(0, timeMatch.index));
    if (!days || days.length === 0) continue;

    const startH = Number(timeMatch[1]);
    const startM = Number(timeMatch[2]);
    const endH = Number(timeMatch[3]);
    const endM = Number(timeMatch[4]);
    if (startH > 23 || startM > 59 || endH > 24 || endM > 59) continue;

    parsedRules.push({
      days,
      startMin: startH * 60 + startM,
      endMin: endH * 60 + endM,
    });
  }

  if (parsedRules.length === 0) return null;

  const { dayIndex, minutes } = getJakartaDayAndMinutes(now);
  const matchingRule = parsedRules.find((rule) => rule.days.includes(dayIndex));
  if (!matchingRule) {
    return { isOpen: false, is24Hours: false, label: "Sedang Tutup" };
  }

  const isOpen =
    matchingRule.endMin > matchingRule.startMin
      ? minutes >= matchingRule.startMin && minutes < matchingRule.endMin
      : minutes >= matchingRule.startMin || minutes < matchingRule.endMin;

  return {
    isOpen,
    is24Hours: false,
    label: isOpen ? "Buka Sekarang" : "Sedang Tutup",
  };
}

/**
 * Computes a deterministic completeness score from existing workshop fields for directory sorting.
 */
export function getWorkshopCompletenessScore(w: {
  logo_url?: string | null;
  description?: string | null;
  services?: string[];
  benefits?: string[];
  hours?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  profile_article?: string | null;
  promo_title?: string | null;
  maps_url?: string | null;
  instagram?: string | null;
  facebook?: string | null;
  youtube?: string | null;
  tiktok?: string | null;
  website?: string | null;
}): number {
  let score = 0;
  if (w.logo_url) score += 2;
  if (w.description?.trim()) score += 2;
  if (w.services && w.services.length > 0) score += 2;
  if (w.benefits && w.benefits.length > 0) score += 2;
  if (w.hours?.trim()) score += 1;
  if (w.phone?.trim() || w.whatsapp?.trim()) score += 1;
  if (w.profile_article?.trim()) score += 2;
  if (w.promo_title?.trim()) score += 2;
  if (w.maps_url?.trim()) score += 1;
  if (w.instagram || w.facebook || w.youtube || w.tiktok || w.website) score += 1;
  return score;
}

/**
 * Formats an ISO date string to Indonesian localized date format.
 */
export function formatDate(isoString: string | null | undefined): string {
  if (!isoString) return "";
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/**
 * Strips markdown symbols from article content and generates a clean excerpt.
 */
export function stripMarkdownExcerpt(content: string, maxLen = 120): string {
  if (!content) return "";
  const plain = content
    .replace(/[#*`_~>[\]]/g, "")
    .replace(/\(.*?\)/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return plain.length > maxLen ? `${plain.slice(0, maxLen)}…` : plain;
}

/**
 * Generic directory category stopwords.
 * Typing these alone will display all workshops, and typing them followed by
 * another keyword will strip them and match on the subsequent keywords.
 */
export const CATEGORY_STOPWORDS = new Set(["bengkel", "mobil"]);

/**
 * Proximity intent keywords.
 * Typing these triggers user location request and nearest workshop sorting.
 */
export const PROXIMITY_STOPWORDS = new Set(["terdekat", "dekat"]);

export interface ParsedSearchQuery {
  rawQuery: string;
  effectiveTokens: string[];
  isGenericOnly: boolean;
  hasProximityIntent: boolean;
}

/**
 * Parses user search query:
 * - Lowercases and trims input.
 * - Extracts tokens.
 * - Identifies whether the search contains only generic category stopwords.
 * - Identifies proximity intent (e.g. "bengkel terdekat", "ac dekat").
 * - Isolates effective search tokens.
 */
export function parseSearchQuery(query: string): ParsedSearchQuery {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) {
    return {
      rawQuery: "",
      effectiveTokens: [],
      isGenericOnly: false,
      hasProximityIntent: false,
    };
  }

  const allTokens = trimmed.split(/\s+/).filter(Boolean);
  const hasProximityIntent = allTokens.some((token) => PROXIMITY_STOPWORDS.has(token));

  const effectiveTokens = allTokens.filter(
    (token) => !CATEGORY_STOPWORDS.has(token) && !PROXIMITY_STOPWORDS.has(token),
  );

  const isGenericOnly = allTokens.length > 0 && effectiveTokens.length === 0;

  return {
    rawQuery: trimmed,
    effectiveTokens,
    isGenericOnly,
    hasProximityIntent,
  };
}

/**
 * Checks if a workshop matches the parsed search query using flexible multi-token AND logic.
 */
export function matchesWorkshopSearch(
  workshop: {
    name: string;
    address: string;
    area?: string | null;
    services?: string[] | null;
    benefits?: string[] | null;
    description?: string | null;
    promo_title?: string | null;
  },
  parsed: ParsedSearchQuery,
): boolean {
  // If query is empty or purely generic stopwords ("bengkel", "mobil", "terdekat"),
  // all workshops match!
  if (parsed.effectiveTokens.length === 0) {
    return true;
  }

  const servicesText = Array.isArray(workshop.services) ? workshop.services.join(" ") : "";
  const benefitsText = Array.isArray(workshop.benefits) ? workshop.benefits.join(" ") : "";
  const searchableText =
    `${workshop.name} ${workshop.address} ${workshop.area ?? ""} ${servicesText} ${benefitsText} ${workshop.description ?? ""} ${workshop.promo_title ?? ""}`.toLowerCase();

  // Multi-token AND logic: every effective token must be present in the workshop details
  return parsed.effectiveTokens.every((token) => searchableText.includes(token));
}

/**
 * Calculates great-circle distance between two latitude/longitude points in kilometers
 * using the Haversine formula.
 */
export function calculateDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371; // Earth's mean radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;
  return Math.round(distance * 10) / 10;
}

/**
 * Formats a distance in km into a human-friendly Indonesian label.
 * e.g. 0.4 km -> "400 m", 1.2 km -> "1.2 km"
 */
export function formatDistance(distanceKm: number): string {
  if (distanceKm < 1) {
    const meters = Math.round(distanceKm * 1000);
    return `${meters} m`;
  }
  return `${distanceKm.toFixed(1)} km`;
}
