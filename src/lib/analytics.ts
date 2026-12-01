import { supabase } from "@/integrations/supabase/client";
import { AnalyticsEventSchema, type AnalyticsEventPayload } from "@/lib/schemas/admin";

export type AnalyticsEventType = AnalyticsEventPayload["eventType"];

export interface TrackEventInput {
  eventType: AnalyticsEventType;
  workshopId?: string | undefined;
  articleId?: string | undefined;
}

/**
 * Records lightweight interaction telemetry without blocking UI flows.
 */
export function trackEvent({ eventType, workshopId, articleId }: TrackEventInput): void {
  const parsed = AnalyticsEventSchema.safeParse({ eventType, workshopId, articleId });
  if (!parsed.success) return;

  void supabase
    .from("analytics_events")
    .insert({
      event_type: parsed.data.eventType,
      workshop_id: parsed.data.workshopId ?? null,
      article_id: parsed.data.articleId ?? null,
    })
    .then(() => undefined);
}
