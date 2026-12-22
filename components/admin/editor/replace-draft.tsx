"use client";

import { type ReactElement, useState, useTransition } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { adminEditor, adminPages } from "@/content/admin";
import type { SaveResult } from "@/lib/cms/autosave";

/** A button that asks first, then puts something else in the draft's place. */
export function ReplaceDraft({
  button,
  title,
  body,
  confirm,
  replace,
  onReplaced,
}: {
  button: ReactElement;
  title: string;
  body: string;
  confirm: string;
  replace: () => Promise<SaveResult>;
  /** Loads the new draft. The question stays up until then. */
  onReplaced: () => void;
}) {
  const [problem, setProblem] = useState("");
  const [pending, startTransition] = useTransition();

  function run() {
    setProblem("");
    startTransition(async () => {
      try {
        const result = await replace();
        if (result.ok) onReplaced();
        else if (result.reason === "changed")
          setProblem(adminEditor.replace.changed);
        else setProblem(adminPages.error);
      } catch {
        setProblem(adminPages.error);
      }
    });
  }

  return (
    <AlertDialog onOpenChange={() => setProblem("")}>
      <AlertDialogTrigger render={button} />
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{body}</AlertDialogDescription>
        </AlertDialogHeader>
        <p role="alert" className="min-h-5 text-sm text-destructive">
          {problem}
        </p>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>
            {adminPages.cancel}
          </AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={pending}
            focusableWhenDisabled
            onClick={run}
          >
            {pending ? adminPages.working : confirm}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
