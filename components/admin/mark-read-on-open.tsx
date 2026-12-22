"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import { setSubmissionStatus } from "@/app/admin/(dashboard)/submissions/actions";

/**
 * Marks a new submission read once, from an effect. Never during server
 * render: Link prefetch would mark rows read from hover. Only the status the
 * page opened with counts, so Not spam and Mark as unread stay New.
 */
export function MarkReadOnOpen({ id, isNew }: { id: string; isNew: boolean }) {
  const router = useRouter();
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    if (!isNew) return;
    setSubmissionStatus(id, "read")
      .then(() => {
        // This view rendered before the flip, so the sidebar badge and tab
        // counts in it are already stale; refresh pulls the new numbers.
        router.refresh();
      })
      .catch((error) => console.error("[admin] Mark-read failed:", error));
  }, [id, isNew, router]);
  return null;
}
