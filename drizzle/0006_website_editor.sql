CREATE TYPE "public"."content_kind" AS ENUM('page', 'division', 'project', 'post', 'shared');--> statement-breakpoint
CREATE TYPE "public"."media_kind" AS ENUM('photo', 'logo');--> statement-breakpoint
CREATE TABLE "content_docs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" "content_kind" DEFAULT 'page' NOT NULL,
	"key" varchar(200),
	"origin" varchar(200),
	"draft" jsonb NOT NULL,
	"published" jsonb,
	"draft_rev" integer DEFAULT 1 NOT NULL,
	"position" integer,
	"deleted_at" timestamp with time zone,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" varchar(80) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "content_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"doc_id" uuid NOT NULL,
	"record" jsonb NOT NULL,
	"published_by" varchar(80) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "media" (
	"file" varchar(120) PRIMARY KEY NOT NULL,
	"alt" varchar(300) DEFAULT '' NOT NULL,
	"bytes" integer NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"blur_data" text NOT NULL,
	"kind" "media_kind" DEFAULT 'photo' NOT NULL,
	"created_by" varchar(80) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "redirects" (
	"from" varchar(200) PRIMARY KEY NOT NULL,
	"to" varchar(200) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "content_versions" ADD CONSTRAINT "content_versions_doc_id_content_docs_id_fk" FOREIGN KEY ("doc_id") REFERENCES "public"."content_docs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "content_docs_key" ON "content_docs" USING btree ("key");--> statement-breakpoint
CREATE INDEX "content_versions_doc_created_idx" ON "content_versions" USING btree ("doc_id","created_at" DESC NULLS LAST);