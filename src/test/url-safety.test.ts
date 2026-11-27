import { describe, expect, it } from "vitest";
import {
  isAllowedGoogleMapsUrl,
  isPrivateOrInternalHost,
  isSafeExternalHttpUrl,
} from "@/lib/url-safety";

describe("url-safety", () => {
  it("detects private, loopback, and metadata hosts", () => {
    expect(isPrivateOrInternalHost("localhost")).toBe(true);
    expect(isPrivateOrInternalHost("127.0.0.1")).toBe(true);
    expect(isPrivateOrInternalHost("169.254.169.254")).toBe(true);
    expect(isPrivateOrInternalHost("10.0.0.5")).toBe(true);
    expect(isPrivateOrInternalHost("192.168.1.1")).toBe(true);
    expect(isPrivateOrInternalHost("172.16.0.1")).toBe(true);
    expect(isPrivateOrInternalHost("[::1]")).toBe(true);
    expect(isPrivateOrInternalHost("2130706433")).toBe(true);
    expect(isPrivateOrInternalHost("bengkelmalang.co.id")).toBe(false);
  });

  it("allows only official Google Maps domains for maps resolution", () => {
    expect(isAllowedGoogleMapsUrl("https://maps.app.goo.gl/abc123")).toBe(true);
    expect(isAllowedGoogleMapsUrl("https://www.google.com/maps/place/Bengkel")).toBe(true);
    expect(isAllowedGoogleMapsUrl("https://maps.google.co.id/?q=-7.9,112.6")).toBe(true);
    expect(isAllowedGoogleMapsUrl("http://169.254.169.254/latest/meta-data")).toBe(false);
    expect(isAllowedGoogleMapsUrl("https://evil.example.com/maps")).toBe(false);
    expect(isAllowedGoogleMapsUrl("file:///etc/passwd")).toBe(false);
  });

  it("blocks credentials, non-http schemes, and internal IPs on external website fetches", () => {
    expect(isSafeExternalHttpUrl("https://bengkel-malang.id")).toBe(true);
    expect(isSafeExternalHttpUrl("http://user:pass@bengkel-malang.id")).toBe(false);
    expect(isSafeExternalHttpUrl("http://localhost:8080/admin")).toBe(false);
    expect(isSafeExternalHttpUrl("http://127.0.0.1:5432")).toBe(false);
    expect(isSafeExternalHttpUrl("javascript:alert(1)")).toBe(false);
  });
});
