const GOOGLE_MAPS_HOST_PATTERNS = [
  /^maps\.app\.goo\.gl$/i,
  /^goo\.gl$/i,
  /^g\.co$/i,
  /^(?:www\.|maps\.)?google\.[a-z.]{2,6}$/i,
];

/**
 * Checks whether a hostname resolves to a private, loopback, link-local, or internal network target.
 */
export function isPrivateOrInternalHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!host) return true;
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return true;
  }

  // IPv6 loopback / unique local / link-local
  if (host === "::1" || host === "::" || /^(fc|fd|fe80)/i.test(host)) {
    return true;
  }

  // Decimal/hex/octal single-integer IPv4 obfuscation
  if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) {
    return true;
  }

  // Standard dotted-quad IPv4 private / reserved ranges
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const a = Number(ipv4[1]);
    const b = Number(ipv4[2]);
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    ) {
      return true;
    }
  }

  return false;
}

export function isAllowedGoogleMapsUrl(rawUrl: string): boolean {
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== "https:" && url.protocol !== "http:") return false;
    if (isPrivateOrInternalHost(url.hostname)) return false;
    return GOOGLE_MAPS_HOST_PATTERNS.some((re) => re.test(url.hostname));
  } catch {
    return false;
  }
}

export function isSafeExternalHttpUrl(rawUrl: string): boolean {
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== "https:" && url.protocol !== "http:") return false;
    if (url.username || url.password) return false;
    return !isPrivateOrInternalHost(url.hostname);
  } catch {
    return false;
  }
}
