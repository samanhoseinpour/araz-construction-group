"use client";

import {
  Bold,
  Heading,
  Italic,
  Link as LinkIcon,
  List,
  type LucideIcon,
} from "lucide-react";
import { useRef, useState } from "react";

import { ADDRESS_LIST } from "@/components/admin/editor/editor-context";
import {
  describedBy,
  FieldFrame,
  type FieldText,
  TextField,
} from "@/components/admin/editor/text-field";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { adminEditor, adminProblems } from "@/content/admin";
import { cleanLink } from "@/lib/cms/links";
import { markLines, markWords, type TextEdit } from "@/lib/cms/rich-edit";

const copy = adminEditor.text;

/** A plain text box whose buttons type the Markdown marks for him. */
export function RichTextInput({
  value,
  max,
  onChange,
  ...frame
}: FieldText & {
  id: string;
  value: string;
  max: number;
  onChange: (value: string) => void;
}) {
  const { id, label, hint, within = "" } = frame;
  const name = within + label;
  const box = useRef<HTMLTextAreaElement>(null);
  const [linking, setLinking] = useState(false);
  const [href, setHref] = useState("");
  const [refused, setRefused] = useState(false);

  function type(edit: (text: string, from: number, to: number) => TextEdit) {
    const area = box.current;
    if (!area) return;
    const { from, to, insert, select } = edit(
      value,
      area.selectionStart,
      area.selectionEnd,
    );
    const next = value.slice(0, from) + insert + value.slice(to);
    if (next.length > max) return;
    area.focus();
    area.setSelectionRange(from, to);
    // Old, but the only way to type into a field that Undo can take back.
    document.execCommand(insert ? "insertText" : "delete", false, insert);
    if (area.value !== next) onChange(next);
    area.setSelectionRange(...select);
  }

  function addLink() {
    const target = cleanLink(href);
    setRefused(!target);
    if (!target) return;
    // A bracket in the address would end the link early.
    const safe = target.replaceAll("(", "%28").replaceAll(")", "%29");
    type((text, from, to) => {
      const words = text.slice(from, to).trim() || copy.sample;
      return {
        from,
        to,
        insert: `[${words}](${safe})`,
        select: [from + 1, from + 1 + words.length],
      };
    });
    setLinking(false);
    setHref("");
  }

  const tool = (label: string, Icon: LucideIcon, onClick: () => void) => (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={`${label}: ${name}`}
      title={label}
      onClick={onClick}
    >
      <Icon />
    </Button>
  );

  return (
    <FieldFrame
      {...frame}
      message={value.length >= max ? adminEditor.field.full : ""}
    >
      <div className="flex flex-wrap gap-1">
        {tool(copy.bold, Bold, () =>
          type((...at) => markWords(...at, "**", copy.sample)),
        )}
        {tool(copy.italic, Italic, () =>
          type((...at) => markWords(...at, "_", copy.sample)),
        )}
        {tool(copy.link, LinkIcon, () => setLinking(!linking))}
        {tool(copy.heading, Heading, () =>
          type((...at) => markLines(...at, "## ")),
        )}
        {tool(copy.list, List, () => type((...at) => markLines(...at, "- ")))}
      </div>
      {linking && (
        <form
          className="rounded-lg bg-muted p-3"
          onSubmit={(event) => {
            event.preventDefault();
            addLink();
          }}
        >
          <TextField
            id={`${id}-href`}
            label={adminEditor.link.href}
            within={`${name}, `}
            hint={refused ? adminProblems.link : adminEditor.link.hint}
            value={href}
            max={500}
            list={ADDRESS_LIST}
            onChange={setHref}
          />
          <Button type="submit" variant="outline" size="sm">
            {copy.addLink}
          </Button>
        </form>
      )}
      <Textarea
        ref={box}
        id={id}
        value={value}
        maxLength={max}
        aria-describedby={describedBy(id, hint)}
        onChange={(event) => onChange(event.target.value.slice(0, max))}
        className="max-h-[60svh] min-h-32"
      />
    </FieldFrame>
  );
}
