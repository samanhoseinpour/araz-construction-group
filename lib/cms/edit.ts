type Item = { id: string };

export function newId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (byte) => (byte % 36).toString(36)).join("");
}

export function moveItem<T extends Item>(
  items: T[],
  id: string,
  by: 1 | -1,
  firstMovable = 0,
): T[] {
  const from = items.findIndex((item) => item.id === id);
  const to = from + by;
  if (from < firstMovable || to < firstMovable || to >= items.length)
    return items;
  const moved = [...items];
  [moved[from], moved[to]] = [moved[to], moved[from]];
  return moved;
}

/** Puts a copy right below. Everything in it that has an id gets a new one. */
export function duplicateItem<T extends Item>(items: T[], id: string): T[] {
  return items.flatMap((item) => {
    if (item.id !== id) return [item];
    const copy = withNewIds(item) as T & { anchor?: string };
    delete copy.anchor; // two sections can't share one jump link
    return [item, copy];
  });
}

export function removeItem<T extends Item>(items: T[], id: string): T[] {
  return items.filter((item) => item.id !== id);
}

/** Two blocks called "Text" become "Text 1" and "Text 2". */
export function numbered(names: readonly string[]): string[] {
  return names.map((name, i) => {
    const same = (list: readonly string[]) =>
      list.filter((other) => other === name).length;
    return same(names) > 1 ? `${name} ${same(names.slice(0, i + 1))}` : name;
  });
}

function withNewIds(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withNewIds);
  if (typeof value !== "object" || value === null) return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, inner]) => [
      key,
      key === "id" ? newId() : withNewIds(inner),
    ]),
  );
}
