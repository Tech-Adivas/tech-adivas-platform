-- Which notice a person agreed to when they sent an enquiry: the site that took it and the version of that site's privacy notice (see lib/consent.ts).
-- Additive and nullable: older rows stay NULL (only consent_at was recorded then). Set by the server, never by the visitor.
ALTER TABLE "leads" ADD COLUMN IF NOT EXISTS "consent_site" TEXT;
ALTER TABLE "leads" ADD COLUMN IF NOT EXISTS "consent_version" TEXT;
