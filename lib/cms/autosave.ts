import { type PageRecord, parseDraft } from "./record";

export type SaveResult =
  | { ok: true; rev: number }
  | { ok: false; reason: "changed"; rev: number; by: string }
  | { ok: false; reason: "invalid" | "deleted" };

/** "saving" starts with the first keystroke, "saved" means all of it is. */
export type SaveState =
  | "saved"
  | "saving"
  | "retrying"
  | "changed"
  | "invalid"
  | "deleted";

export type Autosave = ReturnType<typeof createAutosave<PageRecord>>;

/** Saves a second after the last change, one save at a time. */
export function createAutosave<T>(options: {
  rev: number;
  save(value: T, rev: number): Promise<SaveResult>;
  onState(state: SaveState, by?: string): void;
}) {
  let rev = options.rev;
  let otherRev = rev;
  let state: SaveState = "saved";
  let waiting: { value: T } | null = null;
  let running: Promise<boolean> | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let failures = 0;
  let stopped = false;

  function show(next: SaveState, by?: string) {
    if (next === state) return;
    state = next;
    options.onState(next, by);
  }

  function wait(ms: number) {
    clearTimeout(timer);
    timer = setTimeout(run, ms);
  }

  function run(): Promise<boolean> {
    clearTimeout(timer);
    timer = undefined;
    running ??= saveOnce();
    return running;
  }

  async function saveOnce(): Promise<boolean> {
    const sent = waiting;
    if (!sent) return true;
    const result = await options.save(sent.value, rev).catch(() => null);
    running = null;

    if (!result) {
      show("retrying");
      if (!stopped) wait(1000 * Math.min(30, 2 ** ++failures));
      return false;
    }
    failures = 0;
    if (!result.ok) {
      if (result.reason === "changed") otherRev = result.rev;
      show(result.reason, result.reason === "changed" ? result.by : undefined);
      return false;
    }
    rev = result.rev;
    if (waiting === sent) {
      waiting = null;
      show("saved");
    } else {
      show("saving");
      if (timer === undefined) void run();
    }
    return true;
  }

  async function flush(): Promise<boolean> {
    while (waiting) if (state === "changed" || !(await run())) return false;
    return true;
  }

  function change(value: T) {
    waiting = { value };
    stopped = false;
    // Both have a next step of their own, which takes the newest text along.
    if (state === "retrying" || state === "changed") return;
    show("saving");
    wait(1000);
  }

  return {
    rev: () => rev,
    change,

    /** Text kept from before. Typed on an older revision, it ends in "changed". */
    restore(value: T, typedOn: number) {
      rev = typedOn;
      change(value);
    },

    /** Saves now. False when something is still unsaved. */
    flush,

    /** After "changed": this window's text replaces the other one's. */
    keepMine() {
      rev = otherRev;
      show("saving");
      return flush();
    },

    /** The editor closes: one last save for text not tried yet. */
    stop() {
      stopped = true;
      if (state === "saving") void run();
      else clearTimeout(timer);
    },
  };
}

/**
 * Text the tab still holds from before it was signed out or closed, with the
 * revision it was typed on. Null when the server has it already.
 */
export function pickUp(
  kept: unknown,
  saved: PageRecord,
): { rev: number; record: PageRecord } | null {
  const { rev, record } = (kept ?? {}) as { rev?: unknown; record?: unknown };
  const mine = typeof rev === "number" && parseDraft(record);
  if (!mine || JSON.stringify(mine) === JSON.stringify(saved)) return null;
  return { rev: rev as number, record: mine };
}
