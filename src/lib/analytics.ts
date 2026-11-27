import { supabase } from "@/integrations/supabase/client";

export type AnalyticsEventType =
  "workshop_view" | "whatsapp_click" | "directions_click" | "article_view";

export interface TrackEventInput {
  eventType: AnalyticsEventType;
  workshopId?: string | undefined;
  articleId?: string | undefined;
}

/**
 * Records lightweight interaction telemetry without blocking UI flows.
 */
export function trackEvent({ eventType, workshopId, articleId }: TrackEventInput): void {
  void supabase
    .from("analytics_events")
    .insert({
      event_type: eventType,
      workshop_id: workshopId ?? null,
      article_id: articleId ?? null,
    })
    .then(() => undefined);
}
