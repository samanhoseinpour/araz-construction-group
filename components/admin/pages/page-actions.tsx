"use client";

import { MoreHorizontal } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState, useTransition } from "react";

import {
  deletePage,
  pagesLinkingTo,
  unpublishPage,
} from "@/app/admin/(dashboard)/pages/actions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { adminPages } from "@/content/admin";
import { waitForPage } from "@/lib/cms/wait-for-page";

type Way = "offline" | "delete";

export function PageActions({
  id,
  title,
  live,
  onLeave,
}: {
  id: string;
  title: string;
  live: boolean;
  onLeave: (way: Way) => void;
}) {
  const router = useRouter();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`${adminPages.more} ${title}`}
        className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground pointer-coarse:size-11"
      >
        <MoreHorizontal className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          onClick={() => router.push(`/admin/pages/new?copy=${id}`)}
        >
          {adminPages.copy}
        </DropdownMenuItem>
        {live && (
          <DropdownMenuItem onClick={() => onLeave("offline")}>
            {adminPages.offline}
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onClick={() => onLeave("delete")}
        >
          {adminPages.del}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Asks before a page goes offline or to Deleted, and where visitors go. */
export function LeaveDialog({
  way,
  id,
  live,
  addresses,
  onClose,
}: {
  way: Way;
  id: string;
  live: boolean;
  addresses: { href: string; title: string }[];
  /** Null when it was called off, otherwise what there is to say about it. */
  onClose: (note: string | null) => void;
}) {
  const field = useId();
  const [links, setLinks] = useState<{ path: string; title: string }[]>([]);
  const [forwardTo, setForwardTo] = useState("");
  const [problem, setProblem] = useState("");
  const [pending, startTransition] = useTransition();
  const copy =
    way === "delete" ? adminPages.deleteConfirm : adminPages.offlineConfirm;

  useEffect(() => {
    if (live) pagesLinkingTo(id).then(setLinks, () => {});
  }, [id, live]);

  function confirm() {
    setProblem("");
    startTransition(async () => {
      try {
        const leave = way === "delete" ? deletePage : unpublishPage;
        const { path, problem } = await leave(id, forwardTo);
        if (problem) {
          setProblem(problem);
          return;
        }
        const gone =
          !path || (await waitForPage(path, ({ status }) => status !== 200));
        onClose(gone ? "" : adminPages.slow);
      } catch {
        setProblem(adminPages.error);
      }
    });
  }

  return (
    <AlertDialog
      open
      onOpenChange={(open) => !open && !pending && onClose(null)}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{copy.title}</AlertDialogTitle>
          <AlertDialogDescription>{copy.body}</AlertDialogDescription>
        </AlertDialogHeader>
        {links.length > 0 && (
          <div className="text-sm">
            <p>{adminPages.linkedFrom}</p>
            <ul className="mt-2 list-disc pl-5">
              {links.map(({ path, title }) => (
                <li key={path} className="wrap-anywhere">
                  {title} ({path})
                </li>
              ))}
            </ul>
          </div>
        )}
        {live && (
          <div className="grid gap-2">
            <Label htmlFor={field}>{adminPages.forward.label}</Label>
            <Input
              id={field}
              list={`${field}-addresses`}
              value={forwardTo}
              maxLength={300}
              onChange={(event) => setForwardTo(event.target.value)}
              aria-describedby={`${field}-hint ${field}-problem`}
            />
            <datalist id={`${field}-addresses`}>
              {addresses.map(({ href, title }) => (
                <option key={href} value={href}>
                  {title}
                </option>
              ))}
            </datalist>
            <p id={`${field}-hint`} className="text-sm text-muted-foreground">
              {adminPages.forward.hint}
            </p>
          </div>
        )}
        <p
          id={`${field}-problem`}
          role="alert"
          className="min-h-5 text-sm text-destructive"
        >
          {problem}
        </p>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>
            {adminPages.cancel}
          </AlertDialogCancel>
          <AlertDialogAction onClick={confirm} disabled={pending}>
            {pending ? adminPages.working : copy.confirm}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
