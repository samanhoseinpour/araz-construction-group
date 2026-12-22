import type { Kit, Placed, PropsOf } from "./fields";

/**
 * Every section a page can hold. One definition makes its form, its checks and
 * the props its component gets. A field that goes away or gets a smaller limit
 * would empty it on saved pages, so only add.
 */
const eyebrow = { kind: "text", label: "Small heading", max: 60 } as const;
const heading = { kind: "text", label: "Heading", max: 120 } as const;
const shortHeading = { ...heading, max: 60 } as const;
const lead = { kind: "text", label: "Intro text", max: 300 } as const;
const itemTitle = { kind: "text", label: "Title", max: 80 } as const;
const link = { kind: "link", label: "Link" } as const;
const photo = { kind: "photo", label: "Photo" } as const;
const caption = { kind: "text", label: "Caption" } as const;
const background = {
  kind: "choice",
  label: "Background",
  options: { plain: "Plain", tinted: "Tinted" },
} as const;
const optional = { optional: true } as const;
const paragraphs = (max: number) =>
  ({ kind: "paragraphs", label: "Text", max }) as const;

export const blockDefs = {
  heading: { label: "Heading", fields: { text: { ...heading } } },
  text: {
    label: "Text",
    fields: { body: { kind: "rich", label: "Text", max: 6000 } },
  },
  photo: {
    label: "Photo",
    fields: {
      photo,
      shape: {
        kind: "choice",
        label: "Shape",
        options: { wide: "Wide", square: "Square", tall: "Tall" },
      },
      caption: { ...caption, max: 200, ...optional },
    },
  },
  button: {
    label: "Button",
    fields: {
      link,
      style: {
        kind: "choice",
        label: "Style",
        options: { solid: "Solid", outline: "Outline", arrow: "Arrow link" },
      },
    },
  },
  video: {
    label: "Video",
    fields: {
      url: {
        kind: "video",
        label: "Video link",
        hint: "Copy it from YouTube or Vimeo. Nothing loads until a visitor presses play.",
      },
      title: { kind: "text", label: "What the video shows", max: 120 },
      cover: { kind: "photo", label: "Cover photo" },
    },
  },
} as const satisfies Kit;

const column = <L extends string>(label: L) =>
  ({ kind: "blocks", label, of: blockDefs, max: 12 }) as const;

export const sectionDefs = {
  heading: {
    label: "Page heading",
    hint: "The title at the top. Every page has one.",
    fields: {
      eyebrow: { ...eyebrow, ...optional },
      title: { kind: "text", label: "Main heading", max: 120 },
      lead: { ...lead, ...optional },
    },
  },
  columns: {
    label: "Columns",
    hint: "Text, photos, buttons and video in the arrangement you choose.",
    fields: {
      layout: {
        kind: "choice",
        label: "Layout",
        options: {
          one: "One column",
          equal: "Two equal columns",
          wideLeft: "Two columns, wide left",
          wideRight: "Two columns, wide right",
          three: "Three columns",
          four: "Four columns",
        },
      },
      tone: {
        kind: "choice",
        label: "Background",
        options: { plain: "Plain", tinted: "Tinted", dark: "Dark" },
      },
      spacing: {
        kind: "choice",
        label: "Space above and below",
        options: { normal: "Normal", tight: "Tight", roomy: "Roomy" },
      },
      column1: column("Column 1"),
      column2: {
        ...column("Column 2"),
        when: {
          field: "layout",
          is: ["equal", "wideLeft", "wideRight", "three", "four"],
        },
      },
      column3: {
        ...column("Column 3"),
        when: { field: "layout", is: ["three", "four"] },
      },
      column4: {
        ...column("Column 4"),
        when: { field: "layout", is: ["four"] },
      },
    },
    needsOneOf: ["column1", "column2", "column3", "column4"],
  },
  intro: {
    label: "Text with two photos",
    hint: "A heading and some paragraphs beside two tall photos.",
    fields: {
      eyebrow,
      heading,
      body: paragraphs(2000),
      link: { ...link, ...optional },
      photo1: { kind: "photo", label: "First photo" },
      photo2: { kind: "photo", label: "Second photo" },
      background,
    },
  },
  rows: {
    label: "Text and photo rows",
    hint: "Numbered rows of text with a photo beside each, on alternating sides.",
    fields: {
      rows: {
        kind: "list",
        label: "Rows",
        one: "Row",
        min: 1,
        max: 8,
        item: { text: paragraphs(900), photo: { ...photo, ...optional } },
      },
      background,
    },
  },
  points: {
    label: "Points beside a photo",
    hint: "A few titled points next to one photo.",
    fields: {
      eyebrow: { ...eyebrow, ...optional },
      heading,
      lead: { ...paragraphs(600), label: lead.label },
      points: {
        kind: "list",
        label: "Points",
        one: "Point",
        min: 1,
        max: 4,
        item: { title: itemTitle, text: paragraphs(500) },
      },
      photo,
      background,
    },
  },
  photoBand: {
    label: "Wide photo with text",
    hint: "A photo from edge to edge with large text over it.",
    fields: {
      eyebrow,
      heading,
      lead: { ...lead, ...optional },
      link: { ...link, ...optional },
      photo,
    },
  },
  statement: {
    label: "Big statement",
    hint: "One sentence in large type.",
    fields: {
      eyebrow: { ...eyebrow, ...optional },
      statement: { kind: "text", label: "Statement", max: 240 },
      background,
    },
  },
  gallery: {
    label: "Photo gallery",
    hint: "A grid of photos that open full screen.",
    fields: {
      photos: {
        kind: "list",
        label: "Photos",
        one: "Photo",
        min: 1,
        max: 24,
        item: { photo },
      },
      background,
    },
  },
  compare: {
    label: "Before and after",
    hint: "Two photos of the same place with a slider between them.",
    fields: {
      heading: shortHeading,
      pairs: {
        kind: "list",
        label: "Pairs",
        one: "Pair",
        min: 1,
        max: 8,
        item: {
          before: { kind: "photo", label: "Before" },
          after: { kind: "photo", label: "After" },
          caption: { ...caption, max: 160, ...optional },
        },
      },
      background,
    },
  },
  numbered: {
    label: "Numbered points",
    hint: "Short points side by side, each with a number.",
    fields: {
      heading: shortHeading,
      items: {
        kind: "list",
        label: "Points",
        one: "Point",
        min: 1,
        max: 9,
        item: { title: itemTitle, text: paragraphs(300) },
      },
      background,
    },
  },
  steps: {
    label: "Steps",
    hint: "How something happens, one step below the other.",
    fields: {
      eyebrow: { ...eyebrow, ...optional },
      heading,
      items: {
        kind: "list",
        label: "Steps",
        one: "Step",
        min: 1,
        max: 12,
        item: { title: itemTitle, text: paragraphs(400) },
      },
      background,
    },
  },
  checklist: {
    label: "Checklist",
    hint: "Short lines, such as what a service includes.",
    fields: {
      heading: shortHeading,
      items: {
        kind: "list",
        label: "Lines",
        one: "Line",
        min: 1,
        max: 30,
        item: { text: { kind: "text", label: "Text", max: 160 } },
      },
      background,
    },
  },
  questions: {
    label: "Questions and answers",
    hint: "Questions from the FAQ page, and ones you write for this page.",
    fields: {
      eyebrow: { ...eyebrow, ...optional },
      heading,
      picks: {
        kind: "picks",
        label: "Questions from the FAQ page",
        from: "questions",
        ...optional,
      },
      own: {
        kind: "list",
        label: "Questions for this page",
        one: "Question",
        max: 20,
        item: {
          question: { kind: "text", label: "Question", max: 160 },
          answer: { ...paragraphs(1200), label: "Answer" },
        },
      },
      background,
    },
    needsOneOf: ["picks", "own"],
  },
  divisions: {
    label: "Divisions",
    hint: "Photo cards that open the division pages.",
    fields: {
      eyebrow,
      heading,
      link: { ...link, ...optional },
      picks: {
        kind: "picks",
        label: "Divisions to show",
        hint: "Tick none to show them all.",
        from: "divisions",
        ...optional,
      },
      background,
    },
  },
  team: {
    label: "Team",
    hint: "The moving row of team portraits.",
    fields: { eyebrow, heading, link: { ...link, ...optional }, background },
  },
  partners: {
    label: "Partners",
    hint: "The partner logos.",
    fields: { eyebrow, heading, lead: { ...lead, ...optional }, background },
  },
  contact: {
    label: "Contact panel",
    hint: "The panel at the end of a page that invites people to get in touch.",
    fields: {
      eyebrow: { ...eyebrow, ...optional },
      heading,
      lead: { ...lead, ...optional },
      link,
      photo: {
        ...photo,
        hint: "Leave it empty for the photo the other pages use.",
        ...optional,
      },
    },
  },
} as const satisfies Kit;

export type BlockType = keyof typeof blockDefs;
export type Block = Placed<typeof blockDefs>;
export type SectionType = keyof typeof sectionDefs;
export type SectionProps<T extends SectionType> = PropsOf<
  (typeof sectionDefs)[T]["fields"]
>;
export type Section = Placed<typeof sectionDefs> & {
  hidden?: boolean;
  /** Lets a link such as /page#name jump here. */
  anchor?: string;
};
