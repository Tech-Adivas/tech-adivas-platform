-- Enquiries: a centre-visit request type, an optional preferred callback time, and the page the visitor enquired from.
-- Additive only: existing rows keep their values; old code ignores the new columns.
ALTER TABLE "leads" DROP CONSTRAINT "lead_request_type_check";
ALTER TABLE "leads" ADD CONSTRAINT "lead_request_type_check" CHECK("request_type" IN ('enquiry','fee_request','demo','counselling','callback','visit'));
ALTER TABLE "leads" ADD COLUMN "callback_window" text NOT NULL DEFAULT '';
ALTER TABLE "leads" ADD COLUMN "landing" text NOT NULL DEFAULT '';
-- Anonymous funnel counters (lib/events.ts): goal choice, finder start, recommendation and route views, sample/challenge use, enquiry start, and phone/WhatsApp/directions clicks.
ALTER TABLE "site_events" DROP CONSTRAINT "site_event_name_check";
ALTER TABLE "site_events" ADD CONSTRAINT "site_event_name_check" CHECK("name" IN ('course_view','path_done','path_start','rec_view','goal','route_view','cta_finder','cta_sample','challenge_start','challenge_done','trial_done','enquiry_start','whatsapp_click','phone_click','visit_click'));
