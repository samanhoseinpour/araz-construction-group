"use client";

import { useState } from "react";

import { useEditor } from "@/components/admin/editor/editor-context";
import {
  FieldName,
  type FieldText,
  TextField,
} from "@/components/admin/editor/text-field";
import { findPhotos, Thumbnail } from "@/components/admin/photos/photo-library";
import { PhotoUploader } from "@/components/admin/photos/photo-uploader";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { adminEditor, adminPhotos } from "@/content/admin";
import type { LibraryPhoto } from "@/content/site-photos";
import type { Photo } from "@/lib/cms/fields";

const copy = adminEditor.photo;
const SIDES = Object.entries(copy.sides).map(([value, label]) => ({
  value: value as NonNullable<Photo["side"]>,
  label,
}));

export function PhotoInput({
  id,
  value,
  onChange,
  hint,
  ...name
}: FieldText & {
  id: string;
  value: Photo | null;
  onChange: (value: Photo | null) => void;
}) {
  const { photos, photosReady, addPhoto } = useEditor();
  const [choosing, setChoosing] = useState(false);
  const [search, setSearch] = useState("");
  const { within = "", label } = name;
  const spoken = <span className="sr-only">{within + label}</span>;

  function choose({ src, alt, blurData }: LibraryPhoto) {
    onChange({ src, alt, blurData });
    setChoosing(false);
  }

  return (
    <fieldset id={id} tabIndex={-1} className="min-w-0 pb-5 outline-none">
      <legend className="text-sm leading-none font-medium">
        <FieldName {...name} />
      </legend>
      {hint && <p className="mt-2 text-sm text-muted-foreground">{hint}</p>}
      <div className="mt-2 flex items-center gap-3">
        {value && <Thumbnail photo={value} className="w-24 shrink-0" />}
        <div className="flex flex-wrap gap-2">
          <Dialog open={choosing} onOpenChange={setChoosing}>
            <DialogTrigger render={<Button variant="outline" size="sm" />}>
              {value ? copy.change : copy.choose} {spoken}
            </DialogTrigger>
            <DialogContent className="max-h-[85svh] grid-rows-[auto_auto_minmax(0,1fr)] sm:max-w-3xl">
              <DialogHeader>
                <DialogTitle>{copy.dialog}</DialogTitle>
              </DialogHeader>
              <Input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={adminPhotos.search.placeholder}
                aria-label={adminPhotos.search.placeholder}
              />
              <div className="relative overflow-y-auto">
                <PhotoUploader ready={photosReady} onAdded={addPhoto} />
                <ul className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] gap-3 p-1">
                  {findPhotos(photos, search).map((photo) => (
                    <li key={photo.src}>
                      <button
                        type="button"
                        onClick={() => choose(photo)}
                        className="block w-full cursor-pointer rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Thumbnail
                          photo={{ src: photo.src, alt: "" }}
                          className="w-full"
                        />
                        <span className="mt-1.5 line-clamp-2 text-sm wrap-anywhere text-muted-foreground">
                          {photo.alt || photo.src.split("/").pop()}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </DialogContent>
          </Dialog>
          {value && (
            <Button variant="ghost" size="sm" onClick={() => onChange(null)}>
              {copy.remove} {spoken}
            </Button>
          )}
        </div>
      </div>
      {value && (
        <div className="mt-4 grid gap-2">
          <TextField
            id={`${id}-alt`}
            label={copy.description}
            within={`${within}${label}, `}
            value={value.alt}
            max={300}
            long
            onChange={(alt) => onChange({ ...value, alt })}
          />
          <div className="flex flex-wrap items-center gap-3">
            <Label htmlFor={`${id}-side`}>
              <FieldName label={copy.side} within={`${within}${label}, `} />
            </Label>
            <Select
              items={SIDES}
              value={value.side ?? "center"}
              onValueChange={(side) => side && onChange({ ...value, side })}
            >
              <SelectTrigger id={`${id}-side`} size="sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SIDES.map(({ value, label }) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      )}
    </fieldset>
  );
}
