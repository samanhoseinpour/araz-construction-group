"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";

import type { FrameMessage } from "@/components/admin/editor/preview-bridge";
import { Button } from "@/components/ui/button";
import { adminEditor } from "@/content/admin";
import { cn } from "@/lib/utils";

const copy = adminEditor.frame;
const WIDTHS = { desktop: 1440, phone: 390 };

/** The saved draft as a visitor would see it, on a full-size screen. */
export function PreviewFrame({
  src,
  version,
  show,
  onPick,
  className,
}: {
  src: string;
  /** The saved revision. A new one refreshes the page in the frame. */
  version: number;
  /** The section to scroll to. */
  show: string | null;
  onPick: (section: string) => void;
  className?: string;
}) {
  const [view, setView] = useState<keyof typeof WIDTHS>("desktop");
  const [size, setSize] = useState<{ width: number; height: number }>();
  const [ready, setReady] = useState(false);
  const [first] = useState(version);
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);

  const receive = useEffectEvent((event: MessageEvent<FrameMessage>) => {
    if (
      event.origin !== location.origin ||
      event.source !== frame.current?.contentWindow
    )
      return;
    if (event.data?.type === "preview-ready") setReady(true);
    if (event.data?.type === "preview-pick") onPick(event.data.section);
  });

  useEffect(() => {
    const listen = (event: MessageEvent) => receive(event);
    window.addEventListener("message", listen);
    // The frame appears once its box is measured, so after this listener.
    const observer = new ResizeObserver(([{ contentRect }]) =>
      setSize({ width: contentRect.width, height: contentRect.height }),
    );
    if (box.current) observer.observe(box.current);
    return () => {
      window.removeEventListener("message", listen);
      observer.disconnect();
    };
  }, []);

  const tell = useEffectEvent((message: FrameMessage) =>
    frame.current?.contentWindow?.postMessage(message, location.origin),
  );
  useEffect(() => {
    if (ready && version !== first) tell({ type: "preview-refresh" });
  }, [ready, version, first]);
  useEffect(() => {
    if (ready && show) tell({ type: "preview-show", section: show });
  }, [ready, show]);

  const width = WIDTHS[view];
  const scale = size ? Math.min(1, size.width / width) : 1;

  return (
    <div className={cn("flex min-w-0 flex-col bg-muted", className)}>
      <div className="flex justify-center gap-1 p-2">
        {(["desktop", "phone"] as const).map((name) => (
          <Button
            key={name}
            size="sm"
            variant={view === name ? "outline" : "ghost"}
            aria-pressed={view === name}
            onClick={() => setView(name)}
          >
            {copy[name]}
          </Button>
        ))}
      </div>
      <div ref={box} className="relative min-h-0 flex-1 overflow-hidden">
        {size && (
          <iframe
            ref={frame}
            src={src}
            title={copy.title}
            className="absolute top-0 left-1/2 origin-top -translate-x-1/2 bg-background"
            style={{
              width,
              height: size.height / scale,
              transform: `scale(${scale})`,
            }}
          />
        )}
      </div>
    </div>
  );
}
