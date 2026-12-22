import type { ReactNode } from "react";

import { Container } from "@/components/layout/container";
import { Section } from "@/components/layout/section";
import { Checklist } from "@/components/sections/checklist";
import { Columns } from "@/components/sections/columns";
import { CompanyIntro } from "@/components/sections/company-intro";
import { CompareGallery } from "@/components/sections/compare-gallery";
import { ContactCta } from "@/components/sections/contact-cta";
import { CoverageBand } from "@/components/sections/coverage-band";
import { DeliveryModel } from "@/components/sections/delivery-model";
import { DivisionShowcase } from "@/components/sections/division-showcase";
import { FaqList } from "@/components/sections/faq-list";
import { PageHeader } from "@/components/sections/page-header";
import { PartnerStrip } from "@/components/sections/partner-strip";
import { ProcessTimeline } from "@/components/sections/process-timeline";
import { ProjectGallery } from "@/components/sections/project-gallery";
import { ServiceNarrative } from "@/components/sections/service-narrative";
import { StatementBand } from "@/components/sections/statement-band";
import { TeamMarquee } from "@/components/sections/team-marquee";
import { WhatHappensNext } from "@/components/sections/what-happens-next";
import { faqTopics } from "@/content/faq";
import { siteImages } from "@/content/images";
import { partners } from "@/content/partners";
import { getAllServices } from "@/content/services";
import { teamMembers } from "@/content/team";
import { shownLink } from "@/lib/cms/links";
import {
  type PageRecord,
  shownSections,
  splitParagraphs,
} from "@/lib/cms/record";
import type { SectionProps, SectionType } from "@/lib/cms/sections";
import { cn } from "@/lib/utils";

/**
 * Most components put a text in a single paragraph. There, joined() and the
 * pre-line of Band make a new line look like the new paragraph it is.
 */
const joined = (text: string) => splitParagraphs(text).join("\n\n");

function Band({
  background,
  size,
  children,
}: {
  background: "plain" | "tinted";
  size?: "sm";
  children: ReactNode;
}) {
  return (
    <Section size={size} surface={background === "tinted" ? "muted" : "default"}>
      <Container className="whitespace-pre-line">{children}</Container>
    </Section>
  );
}

/** A band with its heading on top, the way /services opens them. */
function Titled({
  eyebrow,
  heading,
  children,
}: {
  eyebrow: string;
  heading: string;
  children: ReactNode;
}) {
  return (
    <>
      {eyebrow && (
        <p className="text-eyebrow text-muted-foreground">{eyebrow}</p>
      )}
      <h2
        className={cn(eyebrow && "mt-6", "max-w-2xl text-h2 text-balance")}
      >
        {heading}
      </h2>
      <div className="mt-14">{children}</div>
    </>
  );
}

const phases = (items: { title: string; text: string }[]) =>
  items.map(({ title, text }, i) => ({
    index: String(i + 1).padStart(2, "0"),
    title,
    description: joined(text),
  }));

/** A section whose photo or link went missing is left out, not half drawn. */
const drawings: {
  [T in SectionType]: (props: SectionProps<T>) => ReactNode;
} = {
  heading: (props) => <PageHeader {...props} />,
  columns: (props) => <Columns {...props} />,
  intro: ({ body, link, photo1, photo2, background, ...copy }) =>
    photo1 &&
    photo2 && (
      <Band background={background}>
        <CompanyIntro
          copy={{
            ...copy,
            paragraphs: splitParagraphs(body),
            link: shownLink(link),
          }}
          images={[photo1, photo2]}
        />
      </Band>
    ),
  rows: ({ rows, background }) => (
    <Band background={background}>
      <ServiceNarrative
        service={{
          body: rows.map(({ text }) => joined(text)),
          rowImages: rows.map(({ photo }) => photo),
        }}
      />
    </Band>
  ),
  points: ({ lead, points, photo, background, ...title }) =>
    photo && (
      <Band background={background}>
        <Titled {...title}>
          <DeliveryModel
            copy={{
              lead: joined(lead),
              columns: points.map(({ title, text }) => ({
                title,
                body: joined(text),
              })),
              image: photo,
            }}
          />
        </Titled>
      </Band>
    ),
  photoBand: ({ link, photo, ...copy }) =>
    photo && (
      <CoverageBand copy={{ ...copy, link: shownLink(link) }} image={photo} />
    ),
  statement: ({ background, ...copy }) => (
    <Band background={background} size="sm">
      <StatementBand {...copy} />
    </Band>
  ),
  gallery: ({ photos, background }) => (
    <Band background={background}>
      <ProjectGallery images={photos.flatMap(({ photo }) => photo ?? [])} />
    </Band>
  ),
  compare: ({ heading, pairs, background }) => (
    <Band background={background}>
      <CompareGallery
        heading={heading}
        pairs={pairs.flatMap(({ before, after, caption }) =>
          before && after ? { before, after, caption } : [],
        )}
      />
    </Band>
  ),
  numbered: ({ heading, items, background }) => (
    <Band background={background}>
      <h2 className="text-eyebrow text-muted-foreground">{heading}</h2>
      <div className="mt-12">
        <WhatHappensNext steps={phases(items)} />
      </div>
    </Band>
  ),
  steps: ({ items, background, ...title }) => (
    <Band background={background}>
      <Titled {...title}>
        <ProcessTimeline phases={phases(items)} />
      </Titled>
    </Band>
  ),
  checklist: ({ heading, items, background }) => (
    <Band background={background} size="sm">
      <Checklist heading={heading} items={items.map(({ text }) => text)} />
    </Band>
  ),
  questions: ({ picks, own, background, ...title }) => (
    <Band background={background}>
      <Titled {...title}>
        <FaqList
          faqs={[
            ...faqTopics
              .flatMap(({ faqs }) => faqs)
              .filter(({ id }) => id && picks.includes(id)),
            ...own.map(({ question, answer }) => ({
              question,
              answer: joined(answer),
            })),
          ]}
        />
      </Titled>
    </Band>
  ),
  divisions: ({ link, picks, background, ...intro }) => {
    const all = getAllServices();
    const picked = all.filter(({ slug }) => picks.includes(slug));
    return (
      <Band background={background}>
        <DivisionShowcase
          intro={{ ...intro, link: shownLink(link) }}
          services={picked.length ? picked : all}
          linkImage={siteImages.homeAllDivisions}
        />
      </Band>
    );
  },
  team: ({ link, background, ...intro }) => (
    <Band background={background}>
      <TeamMarquee
        intro={{ ...intro, link: shownLink(link) }}
        members={teamMembers}
      />
    </Band>
  ),
  partners: ({ background, ...intro }) => (
    <Band background={background}>
      <PartnerStrip intro={intro} partners={partners} />
    </Band>
  ),
  contact: ({ link, photo, ...copy }) => {
    const target = shownLink(link);
    return (
      target && (
        <ContactCta
          copy={{ ...copy, ...target }}
          image={photo ?? siteImages.contactCta}
        />
      )
    );
  },
};

/** The body of a page made in the editor. */
export function PageSections({
  record,
  preview = false,
}: {
  record: PageRecord;
  /** Marks each section with its id, so the editor can find it. */
  preview?: boolean;
}) {
  return (
    // People paste long addresses and write long button texts, which these
    // components never had to hold. Both break instead of widening a phone.
    <div className="**:data-[slot=button]:h-auto **:data-[slot=button]:min-h-12 **:data-[slot=button]:max-w-full **:data-[slot=button]:py-2 **:data-[slot=button]:text-center **:data-[slot=button]:whitespace-normal [&_:is(h1,h2,h3,p,li)]:wrap-anywhere">
      {shownSections(record).map(({ id, type, props, anchor }) => {
        const Drawing = drawings[type] as (props: object) => ReactNode;
        return (
          <div
            key={id}
            id={anchor || undefined}
            className="scroll-mt-16"
            {...(preview && { "data-section": id })}
          >
            <Drawing {...props} />
          </div>
        );
      })}
    </div>
  );
}
