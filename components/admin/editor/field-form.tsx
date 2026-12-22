"use client";

import { ArrowDown, ArrowUp, ChevronRight, Plus } from "lucide-react";
import { useState } from "react";

import {
  ADDRESS_LIST,
  useEditor,
} from "@/components/admin/editor/editor-context";
import { PhotoInput } from "@/components/admin/editor/photo-input";
import { RichTextInput } from "@/components/admin/editor/rich-text-input";
import {
  FieldName,
  type FieldText,
  TextField,
} from "@/components/admin/editor/text-field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { chip } from "@/components/ui/chip";
import { Label } from "@/components/ui/label";
import { adminEditor } from "@/content/admin";
import {
  duplicateItem,
  moveItem,
  newId,
  numbered,
  removeItem,
} from "@/lib/cms/edit";
import {
  emptyProps,
  type Field,
  type Fields,
  type LinkValue,
  type Photo,
  shownFields,
} from "@/lib/cms/fields";
import { cleanLink } from "@/lib/cms/links";
import { firstWords } from "@/lib/cms/record";

const copy = adminEditor.item;

// A text field ends in an empty line for messages. The others leave as much.
const group = "min-w-0 pb-5 outline-none";

type Props = Record<string, unknown>;
type Of<Kind extends Field["kind"]> = Extract<Field, { kind: Kind }>;

/** A form for whatever a definition lists, one control for each field. */
export function FieldForm({
  fields,
  props,
  at,
  within = "",
  onChange,
}: {
  fields: Fields;
  props: Props;
  /** Starts every field's id: field-<section>-<path in the record>. */
  at: string;
  within?: string;
  onChange: (props: Props) => void;
}) {
  return shownFields(fields, props).map(([name, field]) => (
    <FieldInput
      key={name}
      id={at + name}
      field={field}
      within={within}
      value={props[name]}
      onChange={(value) => onChange({ ...props, [name]: value })}
    />
  ));
}

function FieldInput({
  id,
  field,
  within,
  value,
  onChange,
}: {
  id: string;
  field: Field;
  within: string;
  value: unknown;
  onChange: (value: unknown) => void;
}) {
  const { label, hint, optional } = field;
  const frame = { id, label, hint, optional, within };
  switch (field.kind) {
    case "text":
    case "video": {
      const max = "max" in field ? field.max : 500;
      return (
        <TextField
          {...frame}
          value={value as string}
          max={max}
          long={field.kind === "text" && max > 120}
          onChange={onChange}
        />
      );
    }
    case "paragraphs":
      return (
        <TextField
          {...frame}
          hint={adminEditor.field.paragraphs}
          value={value as string}
          max={field.max}
          long
          onChange={onChange}
        />
      );
    case "rich":
      return (
        <RichTextInput
          {...frame}
          value={value as string}
          max={field.max}
          onChange={onChange}
        />
      );
    case "photo":
      return (
        <PhotoInput
          {...frame}
          value={value as Photo | null}
          onChange={onChange}
        />
      );
    case "link":
      return (
        <LinkInput {...frame} value={value as LinkValue} onChange={onChange} />
      );
    case "choice":
      return (
        <fieldset id={id} className={group}>
          <Legend {...frame} />
          <div className="mt-3 flex flex-wrap gap-2">
            {Object.entries(field.options).map(([option, label]) => (
              <label key={option} className={chip}>
                <input
                  type="radio"
                  name={id}
                  value={option}
                  checked={value === option}
                  onChange={() => onChange(option)}
                  className="sr-only"
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
      );
    case "picks":
      return (
        <PicksInput
          {...frame}
          from={field.from}
          value={value as string[]}
          onChange={onChange}
        />
      );
    case "list":
      return (
        <ListInput
          {...frame}
          field={field}
          value={value as Props[]}
          onChange={onChange}
        />
      );
    case "blocks":
      return (
        <BlocksInput
          {...frame}
          field={field}
          value={value as Block[]}
          onChange={onChange}
        />
      );
  }
}

type Frame<Value> = FieldText & {
  id: string;
  value: Value;
  onChange: (value: Value) => void;
};

function Legend({ hint, ...name }: FieldText) {
  return (
    <>
      <legend className="text-sm leading-none font-medium">
        <FieldName {...name} />
      </legend>
      {hint && <p className="mt-2 text-sm text-muted-foreground">{hint}</p>}
    </>
  );
}

function LinkInput({ id, value, onChange, ...name }: Frame<LinkValue>) {
  const within = `${name.within ?? ""}${name.label}, `;
  return (
    <fieldset id={id} className="min-w-0">
      <Legend {...name} />
      <div className="mt-3 grid gap-2">
        <TextField
          id={`${id}-label`}
          label={adminEditor.link.words}
          within={within}
          value={value.label}
          max={80}
          onChange={(label) => onChange({ ...value, label })}
        />
        <TextField
          id={`${id}-href`}
          label={adminEditor.link.href}
          within={within}
          hint={adminEditor.link.hint}
          value={value.href}
          max={500}
          list={ADDRESS_LIST}
          onChange={(href) => onChange({ ...value, href })}
          onBlur={() => {
            const href = cleanLink(value.href);
            if (href && href !== value.href) onChange({ ...value, href });
          }}
        />
      </div>
    </fieldset>
  );
}

function PicksInput({
  id,
  from,
  value,
  onChange,
  ...name
}: Frame<string[]> & { from: Of<"picks">["from"] }) {
  const options = useEditor().picks[from];
  return (
    <fieldset id={id} tabIndex={-1} className={group}>
      <Legend {...name} />
      <div className="mt-3 grid gap-3">
        {options.map((option) => (
          <Label
            key={option.value}
            className="items-start leading-snug font-normal"
          >
            <Checkbox
              checked={value.includes(option.value)}
              onCheckedChange={(on) =>
                onChange(
                  options
                    .map((other) => other.value)
                    .filter((other) =>
                      other === option.value ? on : value.includes(other),
                    ),
                )
              }
            />
            {option.label}
          </Label>
        ))}
      </div>
    </fieldset>
  );
}

function ListInput({
  field,
  value,
  onChange,
  ...frame
}: Frame<Props[]> & { field: Of<"list"> }) {
  // The items have no ids of their own. These keep each form with its item
  // when one moves.
  const [keys, setKeys] = useState(() => value.map(newId));
  return (
    <Items
      {...frame}
      items={value.map((props, i) => ({ id: keys[i] ?? `${i}`, props }))}
      names={value.map((_, i) => `${field.one} ${i + 1}`)}
      max={field.max}
      fieldsOf={() => field.item}
      adds={[
        {
          label: field.one,
          name: `${copy.add} ${field.one}`,
          make: () => ({ id: newId(), props: emptyProps(field.item) }),
        },
      ]}
      onChange={(items) => {
        setKeys(items.map(({ id }) => id));
        onChange(items.map(({ props }) => props));
      }}
    />
  );
}

type Item = { id: string; props: Props };
type Block = Item & { type: string };

function BlocksInput({
  field,
  value,
  onChange,
  ...frame
}: Frame<Block[]> & { field: Of<"blocks"> }) {
  const { label } = field;
  const names = numbered(
    value.map(
      ({ type }) => field.of[type]?.label ?? adminEditor.section.unknown,
    ),
  );
  return (
    <Items
      {...frame}
      items={value}
      names={names}
      inside={`${label}, `}
      max={field.max}
      fieldsOf={({ type }) =>
        Object.hasOwn(field.of, type) ? field.of[type].fields : undefined
      }
      adds={Object.entries(field.of).map(([type, block]) => ({
        label: block.label,
        name: `${copy.add} ${block.label} ${copy.to} ${label}`,
        make: () => ({ id: newId(), type, props: emptyProps(block.fields) }),
      }))}
      onChange={onChange}
    />
  );
}

/** The rows of a list, or the blocks in a column. */
function Items<T extends Item>({
  id,
  items,
  names,
  inside = "",
  max,
  fieldsOf,
  adds,
  onChange,
  ...name
}: FieldText & {
  id: string;
  items: T[];
  names: string[];
  /** Read out before each name, such as "Column 1, ". */
  inside?: string;
  max: number;
  /** Undefined for something from a later release. */
  fieldsOf: (item: T) => Fields | undefined;
  adds: { label: string; name: string; make: () => T }[];
  onChange: (items: T[]) => void;
}) {
  const { askRemove } = useEditor();
  const [added, setAdded] = useState<string>();
  const full = items.length >= max;

  function grow(next: T[]) {
    setAdded(next.find((item) => !items.includes(item))?.id);
    onChange(next);
  }

  return (
    <fieldset id={id} tabIndex={-1} className={group}>
      <Legend {...name} />
      <ul className="mt-3 grid gap-2">
        {items.map((item, i) => {
          const fields = fieldsOf(item);
          const name = inside + names[i];
          return (
            <ItemForm
              key={item.id}
              inside={inside}
              name={names[i]}
              words={fields ? firstWords(fields, item.props) : ""}
              startsOpen={items.length === 1 || item.id === added}
            >
              <div className="mb-3 flex flex-wrap items-center gap-2">
                {fields && (
                  <>
                    <MoveButtons
                      name={name}
                      first={i === 0}
                      last={i === items.length - 1}
                      onMove={(by) => onChange(moveItem(items, item.id, by))}
                    />
                    <WordButton
                      word={copy.duplicate}
                      name={name}
                      disabled={full}
                      onClick={() => grow(duplicateItem(items, item.id))}
                    />
                  </>
                )}
                <WordButton
                  word={copy.remove}
                  name={name}
                  onClick={() =>
                    askRemove({
                      name,
                      empty: fields !== undefined && isEmpty(fields, item.props),
                      remove: () => onChange(removeItem(items, item.id)),
                      next: id,
                    })
                  }
                />
              </div>
              {fields && (
                <FieldForm
                  fields={fields}
                  props={item.props}
                  at={`${id}.${i}.`}
                  within={`${name}, `}
                  onChange={(props) =>
                    onChange(
                      items.map((other) =>
                        other.id === item.id ? { ...item, props } : other,
                      ),
                    )
                  }
                />
              )}
            </ItemForm>
          );
        })}
      </ul>
      <div className="mt-2 flex flex-wrap gap-2">
        {adds.map(({ label, name, make }) => (
          <Button
            key={label}
            variant="outline"
            size="sm"
            aria-label={name}
            disabled={full}
            onClick={() => grow([...items, make()])}
          >
            <Plus />
            {label}
          </Button>
        ))}
      </div>
    </fieldset>
  );
}

function ItemForm({
  inside,
  name,
  words,
  startsOpen,
  children,
}: {
  inside: string;
  name: string;
  words: string;
  startsOpen: boolean;
  children: React.ReactNode;
}) {
  // Only how it starts. After that he opens and closes it himself.
  const [open] = useState(startsOpen);
  return (
    <li className="min-w-0 rounded-lg border border-border">
      <details open={open} className="group">
        <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg px-3 py-2 text-sm outline-none focus-visible:ring-1 focus-visible:ring-ring pointer-coarse:py-3 [&::-webkit-details-marker]:hidden">
          <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90" />
          <span className="shrink-0 font-medium">
            <FieldName label={name} within={inside} />
          </span>{" "}
          <span className="min-w-0 truncate text-muted-foreground">
            {words}
          </span>
        </summary>
        <div className="grid gap-2 border-t border-border p-3">{children}</div>
      </details>
    </li>
  );
}

export function isEmpty(fields: Fields, props: Props): boolean {
  return JSON.stringify(props) === JSON.stringify(emptyProps(fields));
}

export function WordButton({
  word,
  name,
  ...button
}: React.ComponentProps<typeof Button> & { word: string; name: string }) {
  return (
    <Button variant="outline" size="sm" {...button}>
      {word} <span className="sr-only">{name}</span>
    </Button>
  );
}

export function MoveButtons({
  name,
  first,
  last,
  onMove,
}: {
  name: string;
  first: boolean;
  last: boolean;
  onMove: (by: 1 | -1) => void;
}) {
  const button = (by: 1 | -1, way: string, off: boolean) => (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={`${copy.move} ${name} ${way}`}
      disabled={off}
      // Keeps the keyboard focus on it when the item reaches the end.
      focusableWhenDisabled
      className="aria-disabled:opacity-30"
      onClick={() => onMove(by)}
    >
      {by === -1 ? <ArrowUp /> : <ArrowDown />}
    </Button>
  );
  return (
    <>
      {button(-1, copy.up, first)}
      {button(1, copy.down, last)}
    </>
  );
}
