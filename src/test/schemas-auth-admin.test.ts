import { describe, expect, it } from "vitest";
import { parseWithSchema } from "@/lib/schemas/common";
import {
  ChangePasswordSchema,
  ForgotPasswordSchema,
  LoginSchema,
  RegisterSchema,
  ResetPasswordSchema,
} from "@/lib/schemas/auth";
import {
  AnalyticsEventSchema,
  ApproveApplicationRpcSchema,
  AssignWorkshopOwnerRpcSchema,
  DeleteArticleCoverUrlSchema,
  SetAdminRoleRpcSchema,
  SiteSettingWhatsappSchema,
} from "@/lib/schemas/admin";

const VALID_UUID_1 = "550e8400-e29b-41d4-a716-446655440001";
const VALID_UUID_2 = "550e8400-e29b-41d4-a716-446655440002";

describe("Auth & Password schemas", () => {
  it("validates LoginSchema and normalizes email", () => {
    const ok = parseWithSchema(LoginSchema, {
      email: "  Admin@PPBMR.ID  ",
      password: "secret123",
    });
    expect(ok).toEqual({
      ok: true,
      data: { email: "admin@ppbmr.id", password: "secret123" },
    });

    const bad = parseWithSchema(LoginSchema, { email: "not-an-email", password: "123" });
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(bad.fieldErrors["email"]).toBeTruthy();
      expect(bad.fieldErrors["password"]).toBeTruthy();
    }
  });

  it("validates RegisterSchema name (2-100), email, and password (6-128)", () => {
    const ok = parseWithSchema(RegisterSchema, {
      name: "  Budi Santoso  ",
      email: "  Budi@Example.COM ",
      password: "password123",
    });
    expect(ok).toEqual({
      ok: true,
      data: { name: "Budi Santoso", email: "budi@example.com", password: "password123" },
    });

    const bad = parseWithSchema(RegisterSchema, {
      name: "B",
      email: "budi",
      password: "a".repeat(129),
    });
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(bad.fieldErrors["name"]).toBeTruthy();
      expect(bad.fieldErrors["email"]).toBeTruthy();
      expect(bad.fieldErrors["password"]).toBeTruthy();
    }
  });

  it("validates ForgotPasswordSchema, ResetPasswordSchema, and ChangePasswordSchema", () => {
    expect(parseWithSchema(ForgotPasswordSchema, { email: " user@ppbmr.id " })).toEqual({
      ok: true,
      data: { email: "user@ppbmr.id" },
    });

    const mismatch = parseWithSchema(ResetPasswordSchema, {
      password: "password1",
      confirmPassword: "password2",
    });
    expect(mismatch.ok).toBe(false);
    if (!mismatch.ok) expect(mismatch.fieldErrors["confirmPassword"]).toBeTruthy();

    const okChange = parseWithSchema(ChangePasswordSchema, {
      password: "newpassword1",
      confirmPassword: "newpassword1",
    });
    expect(okChange.ok).toBe(true);
  });
});

describe("Admin RPC, Site Settings, Storage URL & Analytics schemas", () => {
  it("validates ApproveApplicationRpcSchema, AssignWorkshopOwnerRpcSchema, and SetAdminRoleRpcSchema", () => {
    expect(
      parseWithSchema(ApproveApplicationRpcSchema, {
        _application_id: VALID_UUID_1,
        _lat: -7.98,
        _lng: 112.63,
      }).ok,
    ).toBe(true);

    expect(
      parseWithSchema(ApproveApplicationRpcSchema, {
        _application_id: "bad-id",
        _lat: 95,
        _lng: 112.63,
      }).ok,
    ).toBe(false);

    expect(
      parseWithSchema(AssignWorkshopOwnerRpcSchema, {
        _workshop_id: VALID_UUID_1,
        _email: "",
      }).ok,
    ).toBe(true);

    expect(
      parseWithSchema(AssignWorkshopOwnerRpcSchema, {
        _workshop_id: VALID_UUID_1,
        _email: "  Owner@PPBMR.ID ",
      }),
    ).toEqual({
      ok: true,
      data: { _workshop_id: VALID_UUID_1, _email: "owner@ppbmr.id" },
    });

    expect(
      parseWithSchema(AssignWorkshopOwnerRpcSchema, {
        _workshop_id: VALID_UUID_1,
        _email: "bukan-email",
      }).ok,
    ).toBe(false);

    expect(
      parseWithSchema(SetAdminRoleRpcSchema, {
        _target_user_id: VALID_UUID_2,
        _grant: true,
      }).ok,
    ).toBe(true);

    expect(
      parseWithSchema(SetAdminRoleRpcSchema, {
        _target_user_id: "invalid",
        _grant: "yes",
      }).ok,
    ).toBe(false);
  });

  it("validates SiteSettingWhatsappSchema (8-15 digits normalized to 62...)", () => {
    expect(parseWithSchema(SiteSettingWhatsappSchema, "0812-3456-7890")).toEqual({
      ok: true,
      data: "6281234567890",
    });
    expect(parseWithSchema(SiteSettingWhatsappSchema, "08123").ok).toBe(false);
    expect(parseWithSchema(SiteSettingWhatsappSchema, "628123456789012345").ok).toBe(false);
    expect(parseWithSchema(SiteSettingWhatsappSchema, "abc").ok).toBe(false);
  });

  it("validates DeleteArticleCoverUrlSchema and AnalyticsEventSchema", () => {
    expect(
      DeleteArticleCoverUrlSchema.safeParse(
        "https://proj.supabase.co/storage/v1/object/public/article-covers/u1/cover.webp",
      ).success,
    ).toBe(true);
    expect(DeleteArticleCoverUrlSchema.safeParse("javascript:alert(1)").success).toBe(false);
    expect(DeleteArticleCoverUrlSchema.safeParse("https://example.com/img.webp").success).toBe(
      false,
    );

    expect(
      parseWithSchema(AnalyticsEventSchema, {
        eventType: "workshop_view",
        workshopId: VALID_UUID_1,
      }).ok,
    ).toBe(true);

    expect(
      parseWithSchema(AnalyticsEventSchema, {
        eventType: "workshop_view",
      }).ok,
    ).toBe(false);

    expect(
      parseWithSchema(AnalyticsEventSchema, {
        eventType: "article_view",
        articleId: "not-a-uuid",
      }).ok,
    ).toBe(false);
  });
});
