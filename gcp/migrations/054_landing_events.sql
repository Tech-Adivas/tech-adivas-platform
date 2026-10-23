-- Traffic sources and landing pages: a "landing" event whose reference is a fixed "source:page" code (lib/landing.ts). Counts only; nothing identifies anyone.
ALTER TABLE "site_events" DROP CONSTRAINT "site_event_name_check";
ALTER TABLE "site_events" ADD CONSTRAINT "site_event_name_check" CHECK("name" IN ('course_view','path_done','path_start','rec_view','goal','route_view','cta_finder','cta_sample','challenge_start','challenge_done','trial_done','enquiry_start','whatsapp_click','phone_click','visit_click','landing'));
