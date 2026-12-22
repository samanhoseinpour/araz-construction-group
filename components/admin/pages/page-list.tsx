"use client";

import Form from "next/form";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { restorePage } from "@/app/admin/(dashboard)/pages/actions";
import { LeaveDialog, PageActions } from "@/components/admin/pages/page-actions";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { adminPages } from "@/content/admin";
import type { DocStatus, DocView } from "@/lib/db/content";
import { cn } from "@/lib/utils";

export type PageRow = {
  id: string;
  title: string;
  path: string;
  livePath: string | null;
  status: DocStatus;
  /** Written on the server, so the browser's clock can't disagree. */
  changed: string;
};

const TABS = Object.entries(adminPages.tabs) as [DocView, string][];

function pagesHref(view: DocView, q = ""): string {
  const query = new URLSearchParams();
  if (view !== "all") query.set("view", view);
  if (q) query.set("q", q);
  return `/admin/pages?${query}`.replace(/\?$/, "");
}

export function PageList({
  rows,
  view,
  q,
  addresses,
}: {
  rows: PageRow[];
  view: DocView;
  q?: string;
  addresses: { href: string; title: string }[];
}) {
  const router = useRouter();
  const [leaving, setLeaving] = useState<{
    way: "offline" | "delete";
    row: PageRow;
  }>();
  const [note, setNote] = useState("");
  const [pending, startTransition] = useTransition();

  function restore(id: string) {
    startTransition(async () => {
      try {
        await restorePage(id);
        setNote(adminPages.restored);
      } catch {
        setNote(adminPages.error);
      }
      router.refresh();
    });
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-h2">{adminPages.title}</h1>
        <Link
          href="/admin/pages/new"
          className={buttonVariants({ variant: "brand" })}
        >
          {adminPages.new.title}
        </Link>
      </div>
      <p className="mt-3 max-w-prose text-muted-foreground">
        {adminPages.lead}
      </p>

      <nav
        aria-label={adminPages.tabsLabel}
        className="-mx-4 mt-4 overflow-x-auto border-b border-border px-4 scrollbar-none sm:mt-6 md:mx-0 md:px-0"
      >
        <div className="flex items-center gap-x-5 text-sm whitespace-nowrap sm:gap-x-6">
          {TABS.map(([key, label]) => (
            <Link
              key={key}
              href={pagesHref(key, q)}
              aria-current={view === key ? "page" : undefined}
              className={cn(
                "py-3 transition-colors",
                view === key
                  ? "font-medium text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {label}
            </Link>
          ))}
        </div>
      </nav>

      <Form
        key={q}
        action="/admin/pages"
        role="search"
        className="mt-6 flex flex-wrap items-center gap-2"
      >
        {view !== "all" && <input type="hidden" name="view" value={view} />}
        <Input
          type="search"
          name="q"
          defaultValue={q}
          maxLength={200}
          placeholder={adminPages.search.label}
          aria-label={adminPages.search.label}
          className="max-w-sm flex-1 basis-48"
        />
        <Button type="submit" variant="outline">
          {adminPages.search.submit}
        </Button>
        {q && (
          <Link
            href={pagesHref(view)}
            className={buttonVariants({ variant: "ghost" })}
          >
            {adminPages.search.clear}
          </Link>
        )}
      </Form>

      <p role="status" className="mt-4 min-h-5 text-sm text-muted-foreground">
        {note}
      </p>
      {rows.length === 0 && (
        <p className="mt-2 text-muted-foreground">
          {view === "all" && !q ? adminPages.empty.all : adminPages.empty.filtered}
        </p>
      )}
      <ul aria-label={adminPages.title}>
        {rows.map((row) => (
          <li
            key={row.id}
            className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-border py-3.5 sm:py-4"
          >
            <div className="min-w-0 flex-1 basis-56">
              <p className="truncate font-medium">{row.title}</p>
              <p className="mt-0.5 truncate text-sm text-muted-foreground">
                {row.path}, {row.changed}
              </p>
            </div>
            <Badge variant={row.livePath ? "secondary" : "outline"}>
              {adminPages.status[row.status]}
            </Badge>
            <div className="flex items-center gap-2">
              {row.status === "deleted" ? (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pending}
                  onClick={() => restore(row.id)}
                >
                  {adminPages.restore}{" "}
                  <span className="sr-only">{row.title}</span>
                </Button>
              ) : (
                <>
                  <Link
                    href={`/admin/edit/${row.id}`}
                    className={buttonVariants({ variant: "outline", size: "sm" })}
                  >
                    {adminPages.edit}{" "}
                    <span className="sr-only">{row.title}</span>
                  </Link>
                  {row.livePath && (
                    <a
                      href={row.livePath}
                      target="_blank"
                      className={buttonVariants({ variant: "ghost", size: "sm" })}
                    >
                      {adminPages.view}{" "}
                      <span className="sr-only">{row.title}</span>
                    </a>
                  )}
                  <PageActions
                    id={row.id}
                    title={row.title}
                    live={row.livePath !== null}
                    onLeave={(way) => setLeaving({ way, row })}
                  />
                </>
              )}
            </div>
          </li>
        ))}
      </ul>

      {leaving && (
        <LeaveDialog
          way={leaving.way}
          id={leaving.row.id}
          live={leaving.row.livePath !== null}
          addresses={addresses}
          onClose={(result) => {
            setLeaving(undefined);
            if (result === null) return;
            setNote(result);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
