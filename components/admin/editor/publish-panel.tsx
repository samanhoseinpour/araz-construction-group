"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import {
  discardChanges,
  publishPage,
} from "@/app/admin/(dashboard)/pages/actions";
import { ReplaceDraft } from "@/components/admin/editor/replace-draft";
import { sectionNames } from "@/components/admin/editor/section-panel";
import { Button, buttonVariants } from "@/components/ui/button";
import { adminEditor, adminPages } from "@/content/admin";
import type { Autosave } from "@/lib/cms/autosave";
import type { Problem } from "@/lib/cms/record";
import type { Section } from "@/lib/cms/sections";
import { waitForPage } from "@/lib/cms/wait-for-page";

const copy = adminEditor.publish;

type Outcome = {
  kind: "live" | "problems" | "unsaved" | "changed" | "error";
  list?: Problem[];
  /** Online, but the site didn't show it before the wait ran out. */
  slow?: boolean;
};

/**
 * The Publish button, and under the bar's first row what visitors see now and
 * how publishing went. Sits in a row that wraps.
 */
export function PublishPanel({
  id,
  auto,
  live,
  changed,
  sections,
  onLive,
  onGoTo,
  onLoadOther,
}: {
  id: string;
  auto: Autosave;
  /** The address visitors use, null while the page isn't live. */
  live: string | null;
  /** The draft has something that isn't live yet. */
  changed: boolean;
  sections: Section[];
  onLive: (path: string, rev: number) => void;
  /** Goes to the field that a message is about. */
  onGoTo: (problem: Problem) => void;
  onLoadOther: () => void;
}) {
  const router = useRouter();
  const button = useRef<HTMLButtonElement>(null);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  async function publish() {
    setBusy(true);
    setOutcome(null);
    setOutcome(await attempt().catch((): Outcome => ({ kind: "error" })));
    setBusy(false);
  }

  async function attempt(): Promise<Outcome> {
    if (!(await auto.flush())) return { kind: "unsaved" };
    const rev = auto.rev();
    const result = await publishPage(id, rev);
    if (!result.ok)
      return result.reason === "changed"
        ? { kind: "changed" }
        : { kind: "problems", list: result.problems };

    const { path, previous, mark, notes } = result;
    onLive(path, rev);
    router.refresh(); // Brings the new version into the history.
    const shown = await waitForPage(path, ({ html }) => html.includes(mark));
    // A renamed page's old address still answers one visit with the old copy.
    if (previous && previous !== path)
      await waitForPage(previous, ({ status }) => status !== 200);
    return { kind: "live", list: notes, slow: !shown };
  }

  const names = sectionNames(sections);
  const list = (outcome?.list ?? []).flatMap((problem) => {
    const { section, field } = problem;
    if (!section)
      return { problem, name: copy.where[field === "sections" ? field : "page"] };
    const at = sections.findIndex(({ id }) => id === section);
    return at === -1 ? [] : { problem, name: names[at] };
  });
  const state = !live ? "draft" : changed ? "changed" : "live";

  return (
    <>
      <Button
        ref={button}
        size="sm"
        disabled={busy || state === "live"}
        focusableWhenDisabled
        className="aria-disabled:opacity-50"
        onClick={publish}
      >
        {copy.button}
      </Button>
      <div className="basis-full text-sm">
        <div className="flex min-h-10 flex-wrap items-center gap-x-1">
          <p role="status" className="mr-auto text-muted-foreground">
            {busy
              ? copy.busy
              : outcome?.slow && !changed
                ? copy.slow
                : adminPages.status[state]}
          </p>
          {live && (
            <>
              <a
                href={live}
                target="_blank"
                className={buttonVariants({ variant: "ghost", size: "sm" })}
              >
                {copy.view}
              </a>
              <ReplaceDraft
                button={
                  <Button variant="ghost" size="sm" disabled={busy || !changed}>
                    {copy.discard.button}
                  </Button>
                }
                title={copy.discard.title}
                body={copy.discard.body}
                confirm={copy.discard.button}
                replace={async () => {
                  await auto.flush();
                  return discardChanges(id, auto.rev());
                }}
                onReplaced={onLoadOther}
              />
            </>
          )}
        </div>
        {outcome && (outcome.kind !== "live" || list.length > 0) && (
          <div
            role="alert"
            className="mb-3 max-h-[35svh] overflow-y-auto rounded-lg bg-muted p-3"
          >
            <p>{outcome.kind === "error" ? adminPages.error : copy[outcome.kind]}</p>
            {list.length > 0 && (
              <ul className="mt-2 grid gap-1.5">
                {list.map(({ problem, name }, i) => (
                  <li key={i}>
                    <button
                      type="button"
                      onClick={() => onGoTo(problem)}
                      className="cursor-pointer rounded-sm text-left wrap-anywhere underline decoration-border underline-offset-4 outline-none hover:decoration-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:py-2"
                    >
                      <span className="font-medium">{name}</span>{" "}
                      {problem.message}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {outcome.kind === "changed" && (
                <Button size="sm" variant="outline" onClick={onLoadOther}>
                  {adminEditor.changed.theirs}
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setOutcome(null);
                  button.current?.focus();
                }}
              >
                {copy.hide}
              </Button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
