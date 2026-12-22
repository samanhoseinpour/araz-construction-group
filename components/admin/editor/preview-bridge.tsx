"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef } from "react";

/** What the draft and the editor around it tell each other. */
export type FrameMessage =
  | { type: "preview-ready" }
  | { type: "preview-pick"; section: string }
  | { type: "preview-refresh" }
  | { type: "preview-show"; section: string };

/** Connects a draft with the editor that frames it. Alone it does nothing. */
export function PreviewBridge({ rev }: { rev: number }) {
  const router = useRouter();
  const wanted = useRef<string>(null);

  const show = useEffectEvent(() => {
    const section = [
      ...document.querySelectorAll<HTMLElement>("[data-section]"),
    ].find(({ dataset }) => dataset.section === wanted.current);
    if (!section) return;
    wanted.current = null;
    // "nearest" leaves a section alone that he can already see.
    section.scrollIntoView({ block: "nearest" });
  });

  const receive = useEffectEvent((event: MessageEvent<FrameMessage>) => {
    if (event.origin !== location.origin || event.source !== window.parent)
      return;
    if (event.data?.type === "preview-refresh") router.refresh();
    if (event.data?.type === "preview-show") {
      wanted.current = event.data.section;
      show();
    }
  });

  useEffect(() => {
    if (window.parent === window) return;
    const tell = (message: FrameMessage) =>
      window.parent.postMessage(message, location.origin);
    const listen = (event: MessageEvent) => receive(event);
    function pick(event: MouseEvent) {
      const target = event.target as Element;
      if (target.closest("a[href]")) event.preventDefault();
      const section =
        target.closest<HTMLElement>("[data-section]")?.dataset.section;
      if (section) tell({ type: "preview-pick", section });
    }
    window.addEventListener("message", listen);
    // Before React's own handlers, which leave a prevented link alone.
    document.addEventListener("click", pick, true);
    tell({ type: "preview-ready" });
    return () => {
      window.removeEventListener("message", listen);
      document.removeEventListener("click", pick, true);
    };
  }, []);

  // A section he just added is only here once the saved draft has arrived.
  useEffect(() => show(), [rev]);

  return null;
}
