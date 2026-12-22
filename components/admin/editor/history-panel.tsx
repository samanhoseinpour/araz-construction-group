"use client";

import { bringBack } from "@/app/admin/(dashboard)/pages/actions";
import { WordButton } from "@/components/admin/editor/field-form";
import { ReplaceDraft } from "@/components/admin/editor/replace-draft";
import { buttonVariants } from "@/components/ui/button";
import { adminEditor } from "@/content/admin";
import type { Autosave } from "@/lib/cms/autosave";

const copy = adminEditor.history;

/** One published version. `at` is ready to show. */
export type Version = { id: string; by: string; at: string };

/** The page as it was each time it went live, the latest first. */
export function HistoryPanel({
  id,
  auto,
  versions,
  onReplaced,
}: {
  id: string;
  auto: Autosave;
  versions: Version[];
  onReplaced: () => void;
}) {
  return (
    <div className="px-4 py-6 text-sm md:px-6">
      <p className="text-muted-foreground">
        {versions.length ? copy.lead : copy.empty}
      </p>
      <ol>
        {versions.map((version, i) => {
          const name = `${copy.version} ${versions.length - i}`;
          return (
            <li key={version.id} className="border-b border-border py-4">
              <p className="font-medium">{name}</p>
              <p className="mt-1 text-muted-foreground">
                {version.at} {copy.by} {version.by}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <a
                  href={`/preview/${id}?version=${version.id}`}
                  target="_blank"
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  {copy.look} <span className="sr-only">{name}</span>
                </a>
                <ReplaceDraft
                  button={<WordButton word={copy.back} name={name} />}
                  title={`${copy.confirm} ${name}?`}
                  body={copy.body}
                  confirm={copy.confirm}
                  replace={async () => {
                    await auto.flush();
                    return bringBack(id, version.id, auto.rev());
                  }}
                  onReplaced={onReplaced}
                />
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
