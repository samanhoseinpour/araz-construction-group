import type { ReactNode } from "react";

import { Container } from "@/components/layout/container";
import { Section } from "@/components/layout/section";
import { PageHeader } from "@/components/sections/page-header";
import { StatementBand } from "@/components/sections/statement-band";
import { type PageRecord, shownSections } from "@/lib/cms/record";
import type { SectionProps, SectionType } from "@/lib/cms/sections";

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
      <Container>{children}</Container>
    </Section>
  );
}

const drawings: {
  [T in SectionType]?: (props: SectionProps<T>) => ReactNode;
} = {
  heading: (props) => <PageHeader {...props} />,
  statement: ({ background, ...copy }) => (
    <Band background={background} size="sm">
      <StatementBand {...copy} />
    </Band>
  ),
};

/** The body of a page made in the editor. */
export function PageSections({ record }: { record: PageRecord }) {
  return shownSections(record).map(({ id, type, props }) => {
    const Drawing = drawings[type] as (props: object) => ReactNode;
    return Drawing && <Drawing key={id} {...props} />;
  });
}
