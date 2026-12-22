/** Replaces from..to with `insert`, then selects what is worth typing over. */
export type TextEdit = {
  from: number;
  to: number;
  insert: string;
  select: [from: number, to: number];
};

// "## ", "- " and "1. " at the start of a line.
const LINE_MARK = /^\s*(?:(?:#{1,6}|[-*+]|\d+[.)])\s+)?/;

/** Puts ** or _ around the chosen words of every line, or takes it away. */
export function markWords(
  text: string,
  from: number,
  to: number,
  mark: string,
  sample: string,
): TextEdit {
  const size = mark.length;
  if (from === to) {
    const start = from + size;
    return {
      from,
      to,
      insert: mark + sample + mark,
      select: [start, start + sample.length],
    };
  }
  // A double click picks the word without the marks around it.
  if (text.slice(from - size, from) === mark && text.startsWith(mark, to)) {
    from -= size;
    to += size;
  }
  const lines = text.slice(from, to).split("\n").map((line) => {
    const before = LINE_MARK.exec(line)![0];
    const words = line.slice(before.length).trimEnd();
    return { before, words, after: line.slice(before.length + words.length) };
  });
  const marked = lines.every(
    ({ words }) =>
      !words ||
      (words.length > 2 * size && words.startsWith(mark) && words.endsWith(mark)),
  );
  const insert = lines
    .map(({ before, words, after }) => {
      if (!words) return before + after;
      const next = marked ? words.replaceAll(mark, "") : mark + words + mark;
      return before + next + after;
    })
    .join("\n");
  return { from, to, insert, select: [from, from + insert.length] };
}

/** Starts the chosen lines with "## " or "- ", or takes it away. */
export function markLines(
  text: string,
  from: number,
  to: number,
  mark: string,
): TextEdit {
  const start = text.slice(0, from).lastIndexOf("\n") + 1;
  // Choosing a whole line often takes its line break along.
  const last = to > from && text[to - 1] === "\n" ? to - 1 : to;
  const stop = text.indexOf("\n", last);
  const end = stop === -1 ? text.length : stop;

  const lines = text.slice(start, end).split("\n");
  const filled = lines.filter((line) => line.trim());
  const marked = filled.length > 0 && filled.every((l) => l.startsWith(mark));
  const insert = lines
    .map((line) => {
      if (!line.trim() && lines.length > 1) return line;
      return (marked ? "" : mark) + line.replace(LINE_MARK, "");
    })
    .join("\n");
  const after = start + insert.length;
  return {
    from: start,
    to: end,
    insert,
    select: [from === to ? after : start, after],
  };
}
