import { beforeEach, describe, expect, it, vi } from "vitest";
import { trackEvent } from "@/lib/analytics";

const mockInsert = vi.fn();

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      insert: mockInsert,
    }),
  },
}));

const VALID_WORKSHOP_ID = "550e8400-e29b-41d4-a716-446655440001";
const VALID_ARTICLE_ID = "550e8400-e29b-41d4-a716-446655440002";

describe("trackEvent", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockInsert.mockResolvedValue({ error: null });
  });

  it("skips Supabase insert when neither workshopId nor articleId is provided or when UUIDs are invalid", () => {
    trackEvent({ eventType: "workshop_view" });
    trackEvent({ eventType: "workshop_view", workshopId: "not-a-uuid" });
    trackEvent({ eventType: "article_view", articleId: "bad-id" });

    expect(mockInsert).not.toHaveBeenCalled();
  });

  it("inserts validated analytics event when valid workshopId or articleId is provided", () => {
    trackEvent({ eventType: "workshop_view", workshopId: VALID_WORKSHOP_ID });
    expect(mockInsert).toHaveBeenCalledWith({
      event_type: "workshop_view",
      workshop_id: VALID_WORKSHOP_ID,
      article_id: null,
    });

    trackEvent({
      eventType: "article_view",
      articleId: VALID_ARTICLE_ID,
      workshopId: VALID_WORKSHOP_ID,
    });
    expect(mockInsert).toHaveBeenCalledWith({
      event_type: "article_view",
      workshop_id: VALID_WORKSHOP_ID,
      article_id: VALID_ARTICLE_ID,
    });
  });
});
