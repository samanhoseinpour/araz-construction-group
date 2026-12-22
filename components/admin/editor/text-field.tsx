import type { ReactNode } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { adminEditor } from "@/content/admin";

const copy = adminEditor.field;

export type FieldText = {
  label: string;
  /** Where the field sits, such as "Row 1, ". Read out, not shown. */
  within?: string;
  optional?: boolean;
  hint?: string;
};

/** A field's name, the same way in a <label> and in a <legend>. */
export function FieldName({ label, within, optional }: FieldText) {
  return (
    <>
      {within && <span className="sr-only">{within}</span>}
      {label}
      {optional && (
        <>
          {" "}
          <span className="font-normal text-muted-foreground">
            {copy.optional}
          </span>
        </>
      )}
    </>
  );
}

/** The hint and the message, for the control they belong to. */
export const describedBy = (id: string, hint?: string) =>
  `${hint ? `${id}-hint ` : ""}${id}-message`;

/** Label on top, then the control, the hint and a line for messages. */
export function FieldFrame({
  id,
  hint,
  message,
  children,
  ...name
}: FieldText & { id: string; message?: string; children: ReactNode }) {
  return (
    <div className="grid min-w-0 gap-2">
      <Label htmlFor={id}>
        <FieldName {...name} />
      </Label>
      {children}
      <div>
        {hint && (
          <p id={`${id}-hint`} className="text-sm text-muted-foreground">
            {hint}
          </p>
        )}
        <p
          id={`${id}-message`}
          role="status"
          className="min-h-5 text-sm text-destructive"
        >
          {message}
        </p>
      </div>
    </div>
  );
}

export function TextField({
  value,
  max,
  long = false,
  list,
  onChange,
  onBlur,
  ...frame
}: FieldText & {
  id: string;
  value: string;
  max: number;
  /** More than one line. */
  long?: boolean;
  list?: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
}) {
  const { id, hint } = frame;
  const control = {
    id,
    value,
    maxLength: max,
    "aria-describedby": describedBy(id, hint),
    // maxLength stops people only. The Claude extension fills fields by script.
    onChange: (event: { target: { value: string } }) =>
      onChange(event.target.value.slice(0, max)),
    onBlur,
  };
  // The browser cuts a text that is too long without a word about it.
  return (
    <FieldFrame {...frame} message={value.length >= max ? copy.full : ""}>
      {long ? (
        <Textarea {...control} className="max-h-[60svh]" />
      ) : (
        <Input {...control} list={list} autoComplete="off" />
      )}
    </FieldFrame>
  );
}
