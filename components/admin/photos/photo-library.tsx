"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition } from "react";

import {
  deletePhotoAction,
  describePhotoAction,
} from "@/app/admin/(dashboard)/photos/actions";
import { PhotoUploader } from "@/components/admin/photos/photo-uploader";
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { adminPhotos } from "@/content/admin";
import type { LibraryPhoto } from "@/content/site-photos";
import { cn } from "@/lib/utils";

export type UploadedPhoto = LibraryPhoto & {
  file: string;
  width: number;
  height: number;
  bytes: number;
  /** The pages that use it now. */
  usedOn: string[];
  /** An earlier version of a page uses it. */
  inHistory: boolean;
};

/** Every word has to be in the description or the file name. */
export function findPhotos<T extends LibraryPhoto>(
  photos: T[],
  search: string,
): T[] {
  const words = search.toLowerCase().split(/\s+/);
  return photos.filter(({ alt, src }) => {
    const text = `${alt} ${src}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

export function PhotoLibrary({
  ready,
  uploaded,
  site,
}: {
  ready: boolean;
  uploaded: UploadedPhoto[];
  site: LibraryPhoto[];
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [deleting, setDeleting] = useState<string>();
  const [problem, setProblem] = useState("");
  const [pending, startTransition] = useTransition();
  const yours = findPhotos(uploaded, search);
  const others = findPhotos(site, search);
  const shown = yours.length + others.length;

  function remove(file: string) {
    startTransition(async () => {
      try {
        const deleted = await deletePhotoAction(file);
        setProblem(deleted ? "" : adminPhotos.nowInUse);
      } catch {
        setProblem(adminPhotos.error);
      }
      setDeleting(undefined);
      router.refresh();
    });
  }

  return (
    <div className="mt-8 grid gap-8">
      <PhotoUploader ready={ready} onAdded={() => router.refresh()} />

      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <Input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={adminPhotos.search.placeholder}
          aria-label={adminPhotos.search.placeholder}
          className="max-w-md"
        />
        <p role="status" className="min-h-5 text-sm text-muted-foreground">
          {search.trim() &&
            `${shown} ${shown === 1 ? adminPhotos.search.matchOne : adminPhotos.search.matchMany}`}
        </p>
      </div>

      <section aria-labelledby="your-photos">
        <h2 id="your-photos" className="text-h3">
          {adminPhotos.yours.title}
        </h2>
        <p role="status" className="min-h-5 text-sm text-destructive">
          {problem}
        </p>
        {uploaded.length === 0 && (
          <p className="text-muted-foreground">{adminPhotos.yours.empty}</p>
        )}
        <ul>
          {yours.map((photo) => (
            <UploadedRow
              key={photo.file}
              photo={photo}
              onDelete={() => setDeleting(photo.file)}
            />
          ))}
        </ul>
      </section>

      <section aria-labelledby="site-photos">
        <h2 id="site-photos" className="text-h3">
          {adminPhotos.site.title}
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {adminPhotos.site.lead}
        </p>
        <ul className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-4">
          {others.map((photo) => (
            <li key={photo.src}>
              <Thumbnail photo={photo} className="w-full" />
              <p className="mt-2 text-sm text-muted-foreground">{photo.alt}</p>
            </li>
          ))}
        </ul>
      </section>

      <AlertDialog
        open={deleting !== undefined}
        onOpenChange={(open) => !open && setDeleting(undefined)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {adminPhotos.deleteConfirm.title}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {adminPhotos.deleteConfirm.body}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              {adminPhotos.deleteConfirm.cancel}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleting && remove(deleting)}
              disabled={pending}
            >
              {adminPhotos.deleteConfirm.confirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/** Unoptimized: the files are small, and Vercel counts every resized copy. */
export function Thumbnail({
  photo,
  className,
}: {
  photo: Pick<LibraryPhoto, "src" | "alt">;
  className?: string;
}) {
  return (
    <Image
      src={photo.src}
      alt={photo.alt}
      width={160}
      height={120}
      unoptimized
      className={cn("aspect-4/3 rounded-lg bg-muted object-cover", className)}
    />
  );
}

function UploadedRow({
  photo,
  onDelete,
}: {
  photo: UploadedPhoto;
  onDelete: () => void;
}) {
  const id = useId();
  const [alt, setAlt] = useState(photo.alt);
  const [note, setNote] = useState<"saved" | "error">();
  const sent = useRef<string | null>(photo.alt);
  const [, startTransition] = useTransition();
  const name = photo.file.replace(/\.avif$/, "");
  const kept = photo.usedOn.length
    ? `${adminPhotos.usedOn} ${photo.usedOn.join(", ")}`
    : photo.inHistory
      ? adminPhotos.inHistory
      : "";

  // Leaving the field saves too, so a description is never lost.
  function save() {
    const next = alt.trim();
    if (next === sent.current) return;
    sent.current = next;
    setNote(undefined);
    startTransition(async () => {
      try {
        await describePhotoAction(photo.file, next);
        setNote("saved");
      } catch {
        sent.current = null;
        setNote("error");
      }
    });
  }

  return (
    <li className="flex flex-col gap-4 border-b border-border py-5 sm:flex-row">
      <Thumbnail photo={photo} className="w-40 shrink-0 self-start" />
      <div className="min-w-0 flex-1">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
          className="grid max-w-xl gap-2"
        >
          <Label htmlFor={`${id}-alt`}>
            {adminPhotos.description.label}{" "}
            <span className="sr-only">{name}</span>
          </Label>
          <div className="flex gap-2">
            <Input
              id={`${id}-alt`}
              value={alt}
              maxLength={300}
              // See TextField: a script can fill in more than maxLength.
              onChange={(event) => setAlt(event.target.value.slice(0, 300))}
              onBlur={save}
            />
            <Button type="submit" variant="outline">
              {adminPhotos.description.save}{" "}
              <span className="sr-only">{name}</span>
            </Button>
          </div>
          <p
            role="status"
            className={cn(
              "min-h-5 text-sm",
              note === "error" ? "text-destructive" : "text-muted-foreground",
            )}
          >
            {note && adminPhotos.description[note]}
          </p>
        </form>
        <p className="tabular text-sm wrap-anywhere text-muted-foreground">
          {name}, {photo.width} × {photo.height},{" "}
          {Math.ceil(photo.bytes / 1024)} KB
          {photo.width < 1200 && `. ${adminPhotos.soft}`}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button
            variant="destructive"
            size="sm"
            disabled={Boolean(kept)}
            aria-describedby={kept ? `${id}-kept` : undefined}
            onClick={onDelete}
          >
            {adminPhotos.del}{" "}
            <span className="sr-only">{name}</span>
          </Button>
          {kept && (
            <p id={`${id}-kept`} className="text-sm text-muted-foreground">
              {kept}
            </p>
          )}
        </div>
      </div>
    </li>
  );
}
