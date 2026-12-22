"use client";

import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { savePage } from "@/app/admin/(dashboard)/pages/actions";
import {
  ADDRESS_LIST,
  EditorProvider,
  type EditorTools,
  type Removal,
} from "@/components/admin/editor/editor-context";
import {
  HistoryPanel,
  type Version,
} from "@/components/admin/editor/history-panel";
import { PreviewFrame } from "@/components/admin/editor/preview-frame";
import { PublishPanel } from "@/components/admin/editor/publish-panel";
import { rowId, SectionPanel } from "@/components/admin/editor/section-panel";
import { SettingsPanel } from "@/components/admin/editor/settings-panel";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { adminEditor, adminPages } from "@/content/admin";
import type { LibraryPhoto } from "@/content/site-photos";
import {
  createAutosave,
  pickUp,
  type SaveState,
} from "@/lib/cms/autosave";
import {
  type PageRecord,
  pageTitle,
  type Problem,
  withSections,
} from "@/lib/cms/record";
import { rememberPlace } from "@/lib/cms/return-to";
import { cn } from "@/lib/utils";

const copy = adminEditor;
const TABS = ["sections", "page", "history"] as const;

export function PageEditor({
  id,
  rev,
  record: loaded,
  live: loadedLive,
  versions,
  section,
  photos,
  photosReady,
  picks,
  addresses,
}: {
  id: string;
  rev: number;
  record: PageRecord;
  /** What visitors see: the address, and the draft revision it matches, 0 if
   * the draft moved on. Null while the page isn't live. */
  live: { path: string; rev: number } | null;
  versions: Version[];
  /** From the address: a section's id, "page" or "history". */
  section?: string;
  photos: LibraryPhoto[];
  photosReady: boolean;
  picks: EditorTools["picks"];
  addresses: { href: string; title: string }[];
}) {
  const router = useRouter();
  const [record, setRecord] = useState(loaded);
  const [saving, setSaving] = useState<{ state: SaveState; by?: string }>({
    state: "saved",
  });
  const [savedRev, setSavedRev] = useState(rev);
  const [live, setLive] = useState(loadedLive);
  const [open, setOpen] = useState(
    section === "page" ||
      section === "history" ||
      loaded.sections.some(({ id }) => id === section)
      ? (section ?? null)
      : null,
  );
  const tab = open === "page" || open === "history" ? open : "sections";
  const [library, setLibrary] = useState(photos);
  const [removal, setRemoval] = useState<Removal>();
  const [asking, setAsking] = useState(false);
  const removed = useRef(false);
  const leaving = useRef(false);

  const [auto] = useState(() =>
    createAutosave<PageRecord>({
      rev,
      async save(value, typedOn) {
        const result = await savePage(id, typedOn, value);
        if (result.ok) setSavedRev(result.rev);
        return result;
      },
      onState(state, by) {
        setSaving({ state, by });
        if (state === "saved") keepText(id, null);
      },
    }),
  );

  function change(next: PageRecord) {
    setRecord(next);
    auto.change(next);
    keepText(id, { rev: auto.rev(), record: next });
  }

  function openPart(next: string | null) {
    setOpen(next);
    window.history.replaceState(
      null,
      "",
      next ? `?section=${next}` : location.pathname,
    );
  }

  function goTo({ section, field }: Problem) {
    // Right away, so that the field is there to go to.
    flushSync(() => openPart(section ?? (field === "sections" ? null : "page")));
    const spot =
      controlOf(`field-${section ?? "page"}-${field}`) ??
      document.getElementById(section ? rowId(section) : "add-section");
    for (let at = spot?.closest("details"); at; at = at.parentElement?.closest("details"))
      at.open = true;
    spot?.focus({ preventScroll: true });
    spot?.scrollIntoView({ block: "center" });
  }

  const restoreKept = useEffectEvent(() => {
    const mine = pickUp(keptText(id), loaded);
    if (!mine) return keepText(id, null);
    setRecord(mine.record);
    auto.restore(mine.record, mine.rev);
  });
  useEffect(() => {
    const timer = setTimeout(() => restoreKept());
    return () => clearTimeout(timer);
  }, []);

  useEffect(
    () => () => {
      auto.stop();
      // Without this, Back would show this page the way it first loaded.
      router.refresh();
    },
    [auto, router],
  );

  const unsaved = saving.state !== "saved";
  useEffect(() => {
    if (!unsaved) return;
    function ask(event: BeforeUnloadEvent) {
      if (!leaving.current) event.preventDefault();
    }
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [unsaved]);

  function loadOther() {
    leaving.current = true;
    keepText(id, null);
    location.reload();
  }

  async function preview() {
    // Opened by the click itself, or the browser would block it.
    const tab = window.open("", "_blank");
    await auto.flush();
    if (tab) tab.location.href = `/preview/${id}`;
  }

  const tools: EditorTools = {
    photos: library,
    photosReady,
    addPhoto: (photo) => setLibrary((all) => [photo, ...all]),
    picks,
    askRemove(next) {
      if (next.empty) {
        document.getElementById(next.next)?.focus({ preventScroll: true });
        next.remove();
        return;
      }
      removed.current = false;
      setRemoval(next);
      setAsking(true);
    },
  };

  return (
    <main className="flex flex-1 flex-col lg:h-svh lg:flex-none">
      <div className="sticky top-0 z-30 border-b border-border bg-background">
        <div className="flex flex-wrap items-center gap-x-3 px-4 pt-3 md:px-6">
          <Button
            variant="ghost"
            size="sm"
            nativeButton={false}
            render={<Link href="/admin/pages" />}
          >
            <ChevronLeft />
            <span className="max-sm:sr-only">{copy.back}</span>
          </Button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-sm font-medium">
              {pageTitle(record) || adminPages.untitled}
            </h1>
            <p className="truncate text-sm text-muted-foreground">
              <span role="status">{copy.status[saving.state]}</span>
              {" · "}
              {record.path}
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={preview}>
            {copy.preview}
          </Button>
          <PublishPanel
            id={id}
            auto={auto}
            live={live && live.path}
            changed={unsaved || live?.rev !== savedRev}
            sections={record.sections}
            onLive={(path, rev) => setLive({ path, rev })}
            onGoTo={goTo}
            onLoadOther={loadOther}
          />
        </div>
        {(saving.state === "changed" ||
          saving.state === "invalid" ||
          saving.state === "deleted") && (
          <div
            role="alert"
            className="border-t border-border bg-muted px-4 py-3 text-sm md:px-6"
          >
            {saving.state === "changed" ? (
              <>
                <p>
                  {saving.by} {copy.changed.by} {copy.changed.hint}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => auto.keepMine()}>
                    {copy.changed.mine}
                  </Button>
                  <Button size="sm" variant="outline" onClick={loadOther}>
                    {copy.changed.theirs}
                  </Button>
                </div>
              </>
            ) : (
              <p>{copy[saving.state]}</p>
            )}
          </div>
        )}
      </div>

      <div className="lg:grid lg:min-h-0 lg:flex-1 lg:grid-cols-[26rem_minmax(0,1fr)]">
        <EditorProvider value={tools}>
          <div className="lg:overflow-y-auto lg:border-r lg:border-border">
            <div
              role="group"
              aria-label={copy.tabs.label}
              className="flex h-12 gap-5 border-b border-border bg-background px-4 md:px-6 lg:sticky lg:top-0 lg:z-10"
            >
              {TABS.map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={name === tab}
                  onClick={() => openPart(name === "sections" ? null : name)}
                  className={cn(
                    "-mb-px cursor-pointer border-b-2 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    name === tab
                      ? "border-foreground font-medium"
                      : "border-transparent text-muted-foreground hover:text-foreground",
                  )}
                >
                  {copy.tabs[name]}
                </button>
              ))}
            </div>
            {tab === "page" && (
              <SettingsPanel record={record} onChange={change} />
            )}
            {tab === "history" && (
              <HistoryPanel
                id={id}
                auto={auto}
                versions={versions}
                onReplaced={loadOther}
              />
            )}
            {tab === "sections" && (
              <SectionPanel
                sections={record.sections}
                open={open}
                onOpen={openPart}
                onChange={(sections) => change(withSections(record, sections))}
              />
            )}
          </div>
        </EditorProvider>
        <PreviewFrame
          src={`/preview/${id}`}
          version={savedRev}
          show={tab === "sections" ? open : null}
          onPick={openPart}
          className="h-[80svh] lg:h-auto"
        />
      </div>

      <datalist id={ADDRESS_LIST}>
        {addresses.map(({ href, title }) => (
          <option key={href} value={href}>
            {title}
          </option>
        ))}
      </datalist>

      <AlertDialog open={asking} onOpenChange={setAsking}>
        <AlertDialogContent
          finalFocus={() =>
            (removed.current &&
              removal &&
              document.getElementById(removal.next)) ||
            true
          }
        >
          <AlertDialogHeader>
            <AlertDialogTitle>
              {copy.removeConfirm.title} {removal?.name}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {copy.removeConfirm.body}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{copy.removeConfirm.cancel}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                removed.current = true;
                removal?.remove();
                setAsking(false);
              }}
            >
              {copy.removeConfirm.confirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}

/** The control for a field. A photo and a link have more than one: then the
 * first that is still empty, or else the link's address. */
function controlOf(id: string): HTMLElement | null {
  const whole = document.getElementById(id);
  if (!(whole instanceof HTMLFieldSetElement)) return whole;
  const texts = whole.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
    ["alt", "label", "href"].map((end) => `[id="${id}-${end}"]`).join(),
  );
  return (
    Array.from(texts).find(({ value }) => !value.trim()) ??
    document.getElementById(`${id}-href`) ??
    whole
  );
}

const KEY = "page-draft:";

/** Unsaved text stays in this tab, so a sign-out or a reload can't lose it. */
function keepText(
  id: string,
  kept: { rev: number; record: PageRecord } | null,
): void {
  rememberPlace(kept && `/admin/edit/${id}`);
  try {
    if (kept) sessionStorage.setItem(KEY + id, JSON.stringify(kept));
    else sessionStorage.removeItem(KEY + id);
  } catch {
    // Without storage, only this window holds it until it is saved.
  }
}

function keptText(id: string): unknown {
  try {
    return JSON.parse(sessionStorage.getItem(KEY + id) ?? "null");
  } catch {
    return null;
  }
}
