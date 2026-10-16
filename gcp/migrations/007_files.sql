-- Uploaded files. The bytes live in private object storage under a random key; this table is the only way to find or authorise a file.
CREATE TABLE "files" (
	"id" text PRIMARY KEY NOT NULL,
	"owner_id" text NOT NULL REFERENCES "students"("id"),
	"context" text NOT NULL,
	"context_id" text NOT NULL,
	"name" text NOT NULL,
	"mime" text NOT NULL,
	"size" BIGINT NOT NULL,
	"sha256" text NOT NULL,
	"storage_key" text NOT NULL UNIQUE,
	"scan" text NOT NULL DEFAULT 'unscanned',
	"created" BIGINT NOT NULL,
	"deleted_at" BIGINT,
	CONSTRAINT "file_context_check" CHECK("context" IN ('assignment_submission')),
	CONSTRAINT "file_size_check" CHECK("size" > 0 AND "size" <= 26214400),
	CONSTRAINT "file_scan_check" CHECK("scan" IN ('unscanned','clean'))
);
CREATE INDEX "file_context_index" ON "files" ("context","context_id") WHERE "deleted_at" IS NULL;
CREATE INDEX "file_owner_index" ON "files" ("owner_id") WHERE "deleted_at" IS NULL;
