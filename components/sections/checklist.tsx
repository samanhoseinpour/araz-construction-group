/** Short lines under hairlines, such as what a service includes. */
export function Checklist({
  heading,
  items,
}: {
  heading: string;
  items: string[];
}) {
  return (
    <div className="grid gap-10 lg:grid-cols-12">
      <h2 className="text-eyebrow text-muted-foreground lg:col-span-4">
        {heading}
      </h2>
      <ul className="border-t border-border lg:col-span-7 lg:col-start-6">
        {items.map((item, i) => (
          <li key={i} className="border-b border-border py-4 text-sm">
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
