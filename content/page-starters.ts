import { divisionsIntro, type SectionIntro, teamIntro } from "@/content/home";
import { ctaVariants } from "@/content/office";
import { partnersIntro } from "@/content/partners";
import type { PageStart } from "@/lib/cms/address";
import { newId } from "@/lib/cms/edit";
import { emptyProps, type Fields } from "@/lib/cms/fields";
import type { PageRecord } from "@/lib/cms/record";
import {
  type Block,
  blockDefs,
  type BlockType,
  type Section,
  sectionDefs,
  type SectionProps,
  type SectionType,
} from "@/lib/cms/sections";

const { label, href, ...invitation } = ctaVariants.services;

function fromIntro({ heading = "", ...intro }: SectionIntro) {
  return { ...intro, heading };
}

/** The words a new section starts with, where the site already has them. */
export const sectionStart: { [T in SectionType]?: Partial<SectionProps<T>> } = {
  divisions: fromIntro(divisionsIntro),
  team: fromIntro(teamIntro),
  partners: fromIntro(partnersIntro),
  contact: { ...invitation, link: { label, href } },
};

export function newBlock(type: BlockType): Block {
  return {
    id: newId(),
    type,
    props: emptyProps(blockDefs[type].fields),
  } as Block;
}

/** Empty fields, with one empty item in every list that needs one. */
export function newSection(type: SectionType): Section {
  const fields: Fields = sectionDefs[type].fields;
  const props: Record<string, unknown> = emptyProps(fields);
  for (const [name, field] of Object.entries(fields))
    if (field.kind === "list" && field.min) props[name] = [emptyProps(field.item)];
  Object.assign(props, sectionStart[type]);
  return { id: newId(), type, props } as Section;
}

function filled<T extends SectionType>(type: T, props: Partial<SectionProps<T>>) {
  const section = newSection(type);
  return { ...section, props: { ...section.props, ...props } } as Section;
}

export function startPage({
  start,
  title,
  path,
  division,
}: {
  start: PageStart;
  title: string;
  path: string;
  division?: string;
}): PageRecord {
  const sections = [filled("heading", { title })];
  if (start === "blank")
    sections.push(filled("columns", { column1: [newBlock("text")] }));
  if (start === "service")
    sections.push(
      newSection("rows"),
      newSection("checklist"),
      newSection("steps"),
      newSection("questions"),
      filled("contact", {
        link: { label, href: division ? `${href}?service=${division}` : href },
      }),
    );
  if (start === "city")
    sections.push(
      filled("columns", {
        layout: "wideLeft",
        column1: [newBlock("text")],
        column2: [newBlock("photo")],
      }),
      newSection("divisions"),
      newSection("questions"),
      newSection("contact"),
    );
  return { path, seo: { title, description: "", noindex: false }, sections };
}
