"use client";

import { describedBy, TextField } from "@/components/admin/editor/text-field";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { adminEditor } from "@/content/admin";
import { tidyAddress } from "@/lib/cms/address";
import type { PageRecord } from "@/lib/cms/record";

const copy = adminEditor.page;

/** The address, and what Google gets to know. */
export function SettingsPanel({
  record,
  onChange,
}: {
  record: PageRecord;
  onChange: (record: PageRecord) => void;
}) {
  const { path, seo } = record;
  const setSeo = (next: Partial<PageRecord["seo"]>) =>
    onChange({ ...record, seo: { ...seo, ...next } });
  const hide = "field-page-seo.noindex";

  return (
    <div className="grid gap-2 px-4 py-6 md:px-6">
      <TextField
        id="field-page-path"
        label={copy.path}
        hint={copy.pathHint}
        value={path}
        max={200}
        onChange={(path) => onChange({ ...record, path })}
        onBlur={() => {
          const tidy = tidyAddress(path);
          if (tidy !== path) onChange({ ...record, path: tidy });
        }}
      />
      <TextField
        id="field-page-seo.title"
        label={copy.title}
        hint={copy.titleHint}
        value={seo.title}
        max={120}
        onChange={(title) => setSeo({ title })}
      />
      <TextField
        id="field-page-seo.description"
        label={copy.description}
        hint={copy.descriptionHint}
        value={seo.description}
        max={300}
        long
        onChange={(description) => setSeo({ description })}
      />
      <div>
        <div className="flex items-center gap-2">
          <Checkbox
            id={hide}
            checked={seo.noindex}
            onCheckedChange={(noindex) => setSeo({ noindex })}
            aria-describedby={describedBy(hide, copy.noindexHint)}
          />
          <Label htmlFor={hide}>{copy.noindex}</Label>
        </div>
        <p
          id={`${hide}-hint`}
          className="mt-2 text-sm text-muted-foreground"
        >
          {copy.noindexHint}
        </p>
      </div>
    </div>
  );
}
