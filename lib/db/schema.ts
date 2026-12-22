import { sql } from "drizzle-orm";
import {
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const submissionStatus = pgEnum("submission_status", [
  "new",
  "read",
  "archived",
  "spam",
]);

export const deliveryStatus = pgEnum("delivery_status", [
  "pending",
  "sent",
  "failed",
]);

// Column caps mirror the zod maxes in app/(site)/contact/schema.ts one for
// one; the action validates before anything reaches an INSERT. No IP and no
// user agent on purpose: /privacy promises the enquiry row holds only what
// the form asked for.
export const submissions = pgTable(
  "submissions",
  {
    // uuid rather than serial: the id rides in notification emails and admin
    // URLs, and a sequential int would leak enquiry volume.
    id: uuid("id").primaryKey().defaultRandom(),
    name: varchar("name", { length: 200 }).notNull(),
    email: varchar("email", { length: 254 }).notNull(),
    phone: varchar("phone", { length: 40 }),
    company: varchar("company", { length: 200 }),
    // varchar(80)[] keeps the per-title cap at the DB level; the cap of 8
    // entries is zod-only, since Postgres arrays carry no length constraint.
    services: varchar("services", { length: 80 }).array(),
    stage: varchar("stage", { length: 40 }),
    message: text("message"),
    status: submissionStatus("status").notNull().default("new"),
    delivery: deliveryStatus("delivery").notNull().default("pending"),
    deliveryError: text("delivery_error"),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index("submissions_status_created_idx").on(t.status, t.createdAt.desc()),
    index("submissions_delivery_idx").on(t.delivery),
    // Trigram GIN indexes carry the inbox's per-keystroke ILIKE '%…%'
    // search; they need pg_trgm, created by drizzle/0002_pg_trgm.sql.
    index("submissions_name_trgm_idx").using("gin", t.name.op("gin_trgm_ops")),
    index("submissions_email_trgm_idx").using(
      "gin",
      t.email.op("gin_trgm_ops"),
    ),
    index("submissions_company_trgm_idx").using(
      "gin",
      t.company.op("gin_trgm_ops"),
    ),
    index("submissions_message_trgm_idx").using(
      "gin",
      t.message.op("gin_trgm_ops"),
    ),
  ],
);

export type Submission = typeof submissions.$inferSelect;

export const rateLimitHits = pgTable(
  "rate_limit_hits",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // Hex HMAC-SHA256 of the client IP. The raw address is never stored.
    ipHash: varchar("ip_hash", { length: 64 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("rate_limit_hits_hash_created_idx").on(t.ipHash, t.createdAt),
  ],
);

export const contentKind = pgEnum("content_kind", [
  "page",
  "division",
  "project",
  "post",
  "shared",
]);

/**
 * One row per page, with its live copy beside its draft, so publishing is one
 * step. The JSON stays `unknown` here: rows outlive releases, and
 * lib/cms/record.ts is what reads them.
 */
export const contentDocs = pgTable(
  "content_docs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    kind: contentKind("kind").notNull().default("page"),
    // The live address, null while offline. Two drafts may want the same
    // address, so the unique index settles it at publish.
    key: varchar("key", { length: 200 }),
    origin: varchar("origin", { length: 200 }),
    draft: jsonb("draft").notNull(),
    published: jsonb("published"),
    draftRev: integer("draft_rev").notNull().default(1),
    position: integer("position"),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => sql`now()`),
    updatedBy: varchar("updated_by", { length: 80 }).notNull(),
  },
  (t) => [uniqueIndex("content_docs_key").on(t.key)],
);

export const contentVersions = pgTable(
  "content_versions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    docId: uuid("doc_id")
      .notNull()
      .references(() => contentDocs.id, { onDelete: "cascade" }),
    record: jsonb("record").notNull(),
    publishedBy: varchar("published_by", { length: 80 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("content_versions_doc_created_idx").on(t.docId, t.createdAt.desc()),
  ],
);

export const mediaKind = pgEnum("media_kind", ["photo", "logo"]);

export const media = pgTable("media", {
  file: varchar("file", { length: 120 }).primaryKey(),
  alt: varchar("alt", { length: 300 }).notNull().default(""),
  bytes: integer("bytes").notNull(),
  width: integer("width").notNull(),
  height: integer("height").notNull(),
  blurData: text("blur_data").notNull(),
  kind: mediaKind("kind").notNull().default("photo"),
  createdBy: varchar("created_by", { length: 80 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const redirects = pgTable("redirects", {
  from: varchar("from", { length: 200 }).primaryKey(),
  to: varchar("to", { length: 200 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
