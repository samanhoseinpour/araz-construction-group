"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useId, useState, useTransition } from "react";

import {
  createPage,
  type NewPageInput,
} from "@/app/admin/(dashboard)/pages/actions";
import { Button } from "@/components/ui/button";
import { chip } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { adminPages } from "@/content/admin";
import { pageKind, suggestAddress, tidyAddress } from "@/lib/cms/address";

const copy = adminPages.new;
const STARTS = Object.entries(copy.start.options) as [
  NewPageInput["start"],
  string,
][];
const START_BY_KIND = { service: "service", area: "city", page: "blank" } as const;

export function NewPageForm({
  divisions,
  pages,
  taken,
  copyFrom: copyFirst = "",
}: {
  divisions: { slug: string; title: string }[];
  /** The pages that can be copied. */
  pages: { id: string; title: string; path: string }[];
  /** Addresses in use. */
  taken: readonly string[];
  /** The page whose Copy was clicked in the list. */
  copyFrom?: string;
}) {
  const router = useRouter();
  const id = useId();
  const [start, setStart] = useState<NewPageInput["start"]>(
    copyFirst ? "copy" : "blank",
  );
  const [division, setDivision] = useState("");
  const [copyFrom, setCopyFrom] = useState(copyFirst);
  // Undefined until typed: the title follows the copied page, the address
  // follows the title.
  const [typedTitle, setTypedTitle] = useState<string>();
  const [typedPath, setTypedPath] = useState<string>();
  const [problem, setProblem] = useState<{ field: string; text: string }>();
  const [pending, startTransition] = useTransition();

  const source =
    start === "copy" ? pages.find((page) => page.id === copyFrom) : undefined;
  const title =
    typedTitle ?? (source ? `${source.title} ${copy.copySuffix}` : "");
  const path = typedPath ?? suggestion();

  function suggestion(): string {
    if (!title.trim()) return "";
    // A copy goes beside the page it came from.
    const kind = source
      ? START_BY_KIND[pageKind(source.path)]
      : start === "copy"
        ? "blank"
        : start;
    return suggestAddress(title, kind, {
      taken,
      divisions: divisions.map(({ slug }) => slug),
      division: source ? source.path.split("/")[2] : division,
    });
  }

  function submit() {
    setProblem(undefined);
    startTransition(async () => {
      try {
        const made = await createPage({
          start,
          title,
          path,
          division: start === "service" && division ? division : undefined,
          copyFrom: source?.id,
        });
        if ("id" in made) router.push(`/admin/edit/${made.id}`);
        else {
          setProblem({ field: made.field, text: made.problem });
          document.getElementById(`${id}-${made.field}`)?.focus();
        }
      } catch {
        setProblem({ field: "form", text: copy.error });
      }
    });
  }

  const field = (
    name: "title" | "path" | "division" | "copyFrom",
    label: string,
    control: ReactNode,
    hint?: string,
  ) => (
    <div className="grid gap-2">
      <Label htmlFor={`${id}-${name}`}>{label}</Label>
      {control}
      {hint && (
        <p id={`${id}-${name}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </p>
      )}
      <p
        id={`${id}-${name}-problem`}
        role="alert"
        className="min-h-5 text-sm text-destructive"
      >
        {problem?.field === name && problem.text}
      </p>
    </div>
  );
  const describedBy = (name: string) =>
    `${id}-${name}-hint ${id}-${name}-problem`;

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className="mt-8 grid gap-6"
    >
      <fieldset className="grid gap-3">
        <legend className="mb-3 text-sm font-medium">{copy.start.label}</legend>
        <div className="flex flex-wrap gap-2">
          {STARTS.map(([value, label]) => (
            <label key={value} className={chip}>
              <input
                type="radio"
                name="start"
                value={value}
                checked={start === value}
                onChange={() => setStart(value)}
                className="sr-only"
              />
              {label}
            </label>
          ))}
        </div>
        <p className="min-h-5 text-sm text-muted-foreground">
          {copy.hints[start]}
        </p>
      </fieldset>

      {start === "service" &&
        field(
          "division",
          copy.division.label,
          <Select
            items={divisions.map(({ slug, title }) => ({
              value: slug,
              label: title,
            }))}
            value={division || null}
            onValueChange={(next) => setDivision(next ?? "")}
          >
            <SelectTrigger id={`${id}-division`} className="w-full">
              <SelectValue placeholder={copy.division.placeholder} />
            </SelectTrigger>
            <SelectContent>
              {divisions.map(({ slug, title }) => (
                <SelectItem key={slug} value={slug}>
                  {title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>,
        )}

      {start === "copy" &&
        field(
          "copyFrom",
          copy.copyFrom.label,
          <Select
            items={pages.map((page) => ({ value: page.id, label: page.title }))}
            value={copyFrom || null}
            onValueChange={(next) => setCopyFrom(next ?? "")}
          >
            <SelectTrigger id={`${id}-copyFrom`} className="w-full">
              <SelectValue placeholder={copy.copyFrom.placeholder} />
            </SelectTrigger>
            <SelectContent>
              {pages.map((page) => (
                <SelectItem key={page.id} value={page.id}>
                  {page.title} ({page.path})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>,
        )}

      {field(
        "title",
        copy.name.label,
        <Input
          id={`${id}-title`}
          value={title}
          maxLength={120}
          // See TextField: a script can fill in more than maxLength.
          onChange={(event) => setTypedTitle(event.target.value.slice(0, 120))}
          aria-describedby={describedBy("title")}
          autoComplete="off"
        />,
        copy.name.hint,
      )}

      {field(
        "path",
        copy.path.label,
        <Input
          id={`${id}-path`}
          value={path}
          maxLength={200}
          onChange={(event) => setTypedPath(event.target.value)}
          // Emptied, it follows the title again.
          onBlur={() =>
            setTypedPath((typed) => (typed ? tidyAddress(typed) : undefined))
          }
          aria-describedby={describedBy("path")}
          autoComplete="off"
        />,
        copy.path.hint,
      )}

      <div className="grid justify-items-start gap-2">
        <Button type="submit" variant="brand" size="lg" disabled={pending}>
          {pending ? copy.submitting : copy.submit}
        </Button>
        <p role="alert" className="min-h-5 text-sm text-destructive">
          {problem?.field === "form" && problem.text}
        </p>
      </div>
    </form>
  );
}
