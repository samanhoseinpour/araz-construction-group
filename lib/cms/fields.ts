import { z } from "zod";

export type Photo = {
  src: string;
  alt: string;
  blurData?: string;
  /** The side that stays in view when the frame crops the photo. */
  side?: "center" | "top" | "bottom" | "left" | "right";
};
export type LinkValue = { label: string; href: string };

type Common = {
  label: string;
  hint?: string;
  optional?: true;
  /** Shows the field only while another field has one of these values. */
  when?: { field: string; is: readonly string[] };
};

export type Field = Common &
  (
    | { kind: "text" | "paragraphs" | "rich"; max: number }
    | { kind: "video" | "photo" | "link" }
    | { kind: "choice"; options: Readonly<Record<string, string>> }
    | { kind: "picks"; from: "divisions" | "questions" }
    | { kind: "list"; item: Fields; one: string; min?: number; max: number }
    | { kind: "blocks"; of: Kit; max: number }
  );
export type Fields = { readonly [name: string]: Field };

/** A set of things a page can hold: its sections, or the blocks in a column. */
export type Kit = {
  readonly [type: string]: {
    label: string;
    hint?: string;
    fields: Fields;
    /** At least one of these has to have something in it. */
    needsOneOf?: readonly string[];
  };
};

type ValueOf<F> = F extends { kind: "text" | "paragraphs" | "rich" | "video" }
  ? string
  : F extends { kind: "photo" }
    ? Photo | null
    : F extends { kind: "link" }
      ? LinkValue
      : F extends { kind: "choice"; options: infer O }
        ? Extract<keyof O, string>
        : F extends { kind: "picks" }
          ? string[]
          : F extends { kind: "list"; item: infer I }
            ? PropsOf<I>[]
            : F extends { kind: "blocks"; of: infer K }
              ? Placed<K>[]
              : never;

export type PropsOf<T> = { -readonly [K in keyof T]: ValueOf<T[K]> };
export type Placed<K> = {
  [T in keyof K & string]: K[T] extends { fields: infer F }
    ? { id: string; type: T; props: PropsOf<F> }
    : never;
}[keyof K & string];

/**
 * "save" refuses a wrong shape. "read" swaps it for the empty value, so an old
 * record never takes a page down. Limits may only grow, for the same reason.
 */
type Mode = "save" | "read";

const PHOTO_SRC = /^\/(images|media)\/[A-Za-z0-9/_-]+\.avif$/;
const BLUR = /^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/;
const photo = z.object({
  src: z.string().max(200).regex(PHOTO_SRC),
  alt: z.string().max(300),
  blurData: z.string().max(3000).regex(BLUR).optional(),
  side: z.enum(["center", "top", "bottom", "left", "right"]).optional(),
});

export function emptyValue(field: Field): unknown {
  switch (field.kind) {
    case "photo":
      return null;
    case "link":
      return { label: "", href: "" };
    case "choice":
      return Object.keys(field.options)[0];
    case "picks":
    case "list":
    case "blocks":
      return [];
    default:
      return "";
  }
}

export function emptyProps<F extends Fields>(fields: F): PropsOf<F> {
  return Object.fromEntries(
    Object.entries(fields).map(([name, field]) => [name, emptyValue(field)]),
  ) as PropsOf<F>;
}

/** The fields in use right now: a two-column layout has no third column. */
export function shownFields(
  fields: Fields,
  props: Record<string, unknown>,
): [name: string, field: Field][] {
  return Object.entries(fields).filter(
    ([, { when }]) => !when || when.is.includes(props[when.field] as string),
  );
}

function valueSchema(field: Field, mode: Mode): z.ZodTypeAny {
  switch (field.kind) {
    case "photo":
      return photo.nullable();
    case "link":
      return z.object({
        label: z.string().max(80),
        href: z.string().max(500),
      });
    case "video":
      return z.string().max(500);
    case "choice":
      return z.enum(Object.keys(field.options) as [string, ...string[]]);
    case "picks":
      return z.array(z.string().max(80)).max(40);
    case "list":
      return z.array(propsSchema(field.item, mode)).max(field.max);
    case "blocks":
      return z.array(placedSchema(field.of, mode)).max(field.max);
    default:
      return z.string().max(field.max);
  }
}

export function propsSchema(fields: Fields, mode: Mode): z.ZodTypeAny {
  return z.object(
    Object.fromEntries(
      Object.entries(fields).map(([name, field]) => {
        const value = valueSchema(field, mode);
        return [
          name,
          mode === "read"
            ? value.catch(() => emptyValue(field))
            : value.default(emptyValue(field) as never),
        ];
      }),
    ),
  );
}

/** A section or block. Types this release doesn't know pass through untouched. */
export function placedSchema(kit: Kit, mode: Mode, extra: z.ZodRawShape = {}) {
  return z
    .object({
      id: z.string().regex(/^[a-z0-9]{4,12}$/),
      type: z.string().max(40),
      props: z.record(z.unknown()),
      ...extra,
    })
    .transform((item, ctx) => {
      if (!Object.hasOwn(kit, item.type as string)) return item;
      const { fields } = kit[item.type as string];
      const props = propsSchema(fields, mode).safeParse(item.props);
      if (props.success) return { ...item, props: props.data };
      props.error.issues.forEach((issue) => ctx.addIssue(issue));
      return z.NEVER;
    });
}
