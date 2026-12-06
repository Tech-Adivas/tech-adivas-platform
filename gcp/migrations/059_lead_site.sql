-- Which website an enquiry came from. Set on the server from the service's surface (never from the visitor), so staff can tell school and TCPS enquiries apart.
-- Additive and nullable: older rows, and rows from a server with no fixed surface, stay NULL. Rows that clearly came from a TCPS page are marked.
ALTER TABLE "leads" ADD COLUMN IF NOT EXISTS "site" TEXT CHECK("site" IS NULL OR "site" IN ('school', 'tcps', 'corporate'));
UPDATE "leads" SET "site" = 'tcps' WHERE "site" IS NULL AND "landing" LIKE '/tcps%';
