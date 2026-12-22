"use client";

import { Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { useEditor } from "@/components/admin/editor/editor-context";
import {
  FieldForm,
  MoveButtons,
  WordButton,
} from "@/components/admin/editor/field-form";
import { TextField } from "@/components/admin/editor/text-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { adminEditor } from "@/content/admin";
import { newSection } from "@/content/page-starters";
import { slugOf } from "@/lib/cms/address";
import {
  duplicateItem,
  moveItem,
  numbered,
  removeItem,
} from "@/lib/cms/edit";
import type { Kit } from "@/lib/cms/fields";
import { firstWords } from "@/lib/cms/record";
import {
  type Section,
  sectionDefs,
  type SectionType,
} from "@/lib/cms/sections";

const copy = adminEditor.section;
const kit: Kit = sectionDefs;
const TYPES = Object.entries(sectionDefs).filter(
  ([type]) => type !== "heading",
) as [SectionType, { label: string; hint: string }][];

/** The button that opens a section's form. */
export const rowId = (id: string) => `section-${id}`;

/** What each section is called, numbered where a page has two of a kind. */
export const sectionNames = (sections: Section[]) =>
  numbered(sections.map(({ type }) => kit[type]?.label ?? copy.unknown));

/** The page's sections in order. The open one shows its form. */
export function SectionPanel({
  sections,
  open,
  onOpen,
  onChange,
}: {
  sections: Section[];
  open: string | null;
  onOpen: (id: string | null) => void;
  onChange: (sections: Section[]) => void;
}) {
  const names = sectionNames(sections);

  /** Shows the section that is new in the list. */
  function grow(next: Section[]) {
    const added = next.find((section) => !sections.includes(section));
    onChange(next);
    if (added) onOpen(added.id);
    return added?.id;
  }

  function add(type: SectionType) {
    const at = sections.findIndex(({ id }) => id === open);
    const place = at === -1 ? sections.length : at + 1;
    return grow(sections.toSpliced(place, 0, newSection(type)));
  }

  return (
    <>
      <ol>
        {sections.map((section, i) => (
          <SectionRow
            key={section.id}
            section={section}
            name={names[i]}
            open={section.id === open}
            first={i <= 1}
            last={i === sections.length - 1}
            onToggle={() => onOpen(section.id === open ? null : section.id)}
            onChange={(next) =>
              onChange(sections.map((other) => (other === section ? next : other)))
            }
            onMove={(by) => onChange(moveItem(sections, section.id, by, 1))}
            onDuplicate={() => grow(duplicateItem(sections, section.id))}
            onRemove={() => {
              onChange(removeItem(sections, section.id));
              if (section.id === open) onOpen(null);
            }}
          />
        ))}
      </ol>
      <div className="p-4 md:px-6">
        <AddSection onAdd={add} />
      </div>
    </>
  );
}

function SectionRow({
  section,
  name,
  open,
  first,
  last,
  onToggle,
  onChange,
  onMove,
  onDuplicate,
  onRemove,
}: {
  section: Section;
  name: string;
  open: boolean;
  first: boolean;
  last: boolean;
  onToggle: () => void;
  onChange: (section: Section) => void;
  onMove: (by: 1 | -1) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}) {
  const { askRemove } = useEditor();
  const { id, type, props, hidden, anchor = "" } = section;
  const known = Object.hasOwn(sectionDefs, type);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    // The section above it may just have closed, which moves this one away.
    toggle.current?.scrollIntoView({ block: "start" });
    // Duplicate sits in the form that just closed and took the focus along.
    if (document.activeElement === document.body)
      toggle.current?.focus({ preventScroll: true });
  }, [open]);

  const removeButton = (
    <WordButton
      word={adminEditor.item.remove}
      name={name}
      onClick={() =>
        askRemove({
          name,
          empty:
            known &&
            JSON.stringify(props) === JSON.stringify(newSection(type).props),
          remove: onRemove,
          next: "add-section",
        })
      }
    />
  );

  if (!known)
    return (
      <li className="flex items-center justify-between gap-3 border-b border-border px-4 py-2 text-sm md:px-6">
        {name}
        {removeButton}
      </li>
    );

  const { fields, hint } = kit[type];
  return (
    <li className="min-w-0 border-b border-border">
      <div className="flex items-center gap-1 px-4 md:px-6">
        <button
          ref={toggle}
          type="button"
          id={rowId(id)}
          aria-expanded={open}
          onClick={onToggle}
          className="flex min-w-0 flex-1 scroll-mt-28 cursor-pointer items-center gap-2 rounded-sm py-3 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring lg:scroll-mt-12"
        >
          <span className="shrink-0 font-medium">{name}</span>{" "}
          {hidden && <Badge variant="outline">{copy.hidden}</Badge>}{" "}
          <span className="min-w-0 truncate text-muted-foreground">
            {firstWords(fields, props)}
          </span>
        </button>
        {type !== "heading" && (
          <MoveButtons name={name} first={first} last={last} onMove={onMove} />
        )}
      </div>
      {open && (
        <div className="grid gap-2 px-4 pt-1 pb-4 md:px-6">
          <p className="mb-3 text-sm text-muted-foreground">{hint}</p>
          {type !== "heading" && (
            <div className="mb-3 flex flex-wrap gap-2">
              <WordButton
                word={adminEditor.item.duplicate}
                name={name}
                onClick={onDuplicate}
              />
              <WordButton
                word={hidden ? copy.show : copy.hide}
                name={name}
                onClick={() =>
                  onChange({ ...section, hidden: hidden ? undefined : true })
                }
              />
              {removeButton}
            </div>
          )}
          <FieldForm
            fields={fields}
            props={props}
            at={`field-${id}-`}
            onChange={(next) =>
              onChange({ ...section, props: next } as Section)
            }
          />
          <TextField
            id={`field-${id}-anchor`}
            label={adminEditor.anchor.label}
            hint={adminEditor.anchor.hint}
            optional
            value={anchor}
            max={40}
            onChange={(next) =>
              onChange({ ...section, anchor: next || undefined })
            }
            onBlur={() => {
              const next = slugOf(anchor, 40);
              if (next !== anchor)
                onChange({ ...section, anchor: next || undefined });
            }}
          />
        </div>
      )}
    </li>
  );
}

function AddSection({
  onAdd,
}: {
  /** Answers with the new section's id. */
  onAdd: (type: SectionType) => string | undefined;
}) {
  const [choosing, setChoosing] = useState(false);
  const added = useRef<string>(undefined);

  return (
    <Dialog
      open={choosing}
      onOpenChange={(open) => {
        added.current = undefined;
        setChoosing(open);
      }}
    >
      <DialogTrigger
        id="add-section"
        render={<Button variant="outline" size="lg" className="w-full" />}
      >
        <Plus />
        {copy.add}
      </DialogTrigger>
      <DialogContent
        className="max-h-[85svh] grid-rows-[auto_minmax(0,1fr)] sm:max-w-2xl"
        finalFocus={() =>
          (added.current && document.getElementById(rowId(added.current))) ||
          true
        }
      >
        <DialogHeader>
          <DialogTitle>{copy.add}</DialogTitle>
          <DialogDescription>{copy.addLead}</DialogDescription>
        </DialogHeader>
        <ul className="grid gap-2 overflow-y-auto p-1 sm:grid-cols-2">
          {TYPES.map(([type, { label, hint }]) => (
            <li key={type}>
              <button
                type="button"
                onClick={() => {
                  added.current = onAdd(type);
                  setChoosing(false);
                }}
                className="h-full w-full cursor-pointer rounded-lg border border-border p-3 text-left transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="font-medium">{label}</span>{" "}
                <span className="mt-1 block text-muted-foreground">{hint}</span>
              </button>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
