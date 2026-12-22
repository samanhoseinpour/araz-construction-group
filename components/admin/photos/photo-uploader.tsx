"use client";

import { useId, useState } from "react";

import type { UploadResult } from "@/app/admin/(dashboard)/photos/upload/route";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { adminPhotos } from "@/content/admin";
import type { LibraryPhoto } from "@/content/site-photos";

type Refusal = keyof typeof adminPhotos.refused;

/** Vercel turns away requests over 4.5 MB before the site sees them. */
const MAX_SENT = 4 * 1024 * 1024;
/** More than any page shows, and always well under MAX_SENT as a JPEG. */
const REDRAWN = 2400;

/** A smaller JPEG copy, or null when this browser can't open the file. */
async function redraw(file: File): Promise<Blob | null> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const { naturalWidth, naturalHeight } = image;
    const scale = Math.min(1, REDRAWN / Math.max(naturalWidth, naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(naturalWidth * scale);
    canvas.height = Math.round(naturalHeight * scale);
    const context = canvas.getContext("2d");
    if (!context) return null;
    // See-through parts would turn black in a JPEG.
    context.fillStyle = "white";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise((done) =>
      canvas.toBlob(done, "image/jpeg", 0.9),
    );
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function send(file: File): Promise<UploadResult | { refused: Refusal }> {
  const heic = /\.hei[cf]$/i.test(file.name);
  // Browsers open some HEIC and AVIF files that the server can't.
  const redrawn =
    heic || /\.avif$/i.test(file.name) || file.size > MAX_SENT
      ? await redraw(file)
      : null;
  const body = redrawn ?? file;
  if (body.size > MAX_SENT) return { refused: heic ? "heic" : "tooBig" };
  const form = new FormData();
  form.append("file", body, file.name);
  try {
    const response = await fetch("/admin/photos/upload", {
      method: "POST",
      body: form,
      redirect: "manual",
    });
    // The only redirect there is goes to the sign-in page.
    if (response.type === "opaqueredirect") return { refused: "signedOut" };
    return response.ok ? await response.json() : { refused: "failed" };
  } catch {
    return { refused: "failed" };
  }
}

/** Adds photos from the computer, one after the other. */
export function PhotoUploader({
  ready,
  onAdded,
}: {
  /** False while no photo store is connected. */
  ready: boolean;
  onAdded: (photo: LibraryPhoto) => void;
}) {
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [refused, setRefused] = useState<{ name: string; why: Refusal }[]>([]);
  const copy = adminPhotos.upload;

  async function add(files: File[]) {
    setBusy(true);
    setRefused([]);
    let added = 0;
    for (const [i, file] of files.entries()) {
      setStatus(`${copy.progress} ${i + 1} ${copy.of} ${files.length}`);
      const result = await send(file);
      if ("photo" in result) {
        added++;
        onAdded(result.photo);
      } else {
        const why = result.refused;
        setRefused((list) => [...list, { name: file.name, why }]);
      }
    }
    setStatus(
      added ? `${added} ${added === 1 ? copy.addedOne : copy.addedMany}` : "",
    );
    setBusy(false);
  }

  if (!ready)
    return <p className="text-sm text-muted-foreground">{copy.off}</p>;

  return (
    <div className="grid max-w-md gap-2">
      <Label htmlFor={id}>{copy.label}</Label>
      <Input
        id={id}
        type="file"
        accept="image/*"
        multiple
        disabled={busy}
        aria-describedby={`${id}-hint`}
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          // Cleared, so the same file can be chosen again after a problem.
          event.target.value = "";
          void add(files);
        }}
      />
      <p id={`${id}-hint`} className="text-sm text-muted-foreground">
        {copy.hint}
      </p>
      <p role="status" className="min-h-5 text-sm text-muted-foreground">
        {status}
      </p>
      <ul role="alert" className="grid gap-1 text-sm text-destructive">
        {refused.map(({ name, why }, i) => (
          <li key={i} className="wrap-anywhere">
            {name}: {adminPhotos.refused[why]}
          </li>
        ))}
      </ul>
    </div>
  );
}
