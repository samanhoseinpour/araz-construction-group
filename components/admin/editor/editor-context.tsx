"use client";

import { createContext, useContext } from "react";

import type { LibraryPhoto } from "@/content/site-photos";

export type Choice = { value: string; label: string };

export type Removal = {
  /** What goes, such as "Steps 2" or "Row 1". */
  name: string;
  /** Nothing in it, so there is no need to ask. */
  empty: boolean;
  remove: () => void;
  /** Id of the element that gets the focus once the Remove button is gone. */
  next: string;
};

/** What every form in the editor may need, however deep it sits. */
export type EditorTools = {
  photos: LibraryPhoto[];
  /** False while no photo store is connected. */
  photosReady: boolean;
  addPhoto: (photo: LibraryPhoto) => void;
  picks: Record<"divisions" | "questions", Choice[]>;
  askRemove: (removal: Removal) => void;
};

const EditorContext = createContext<EditorTools | null>(null);
export const EditorProvider = EditorContext.Provider;

export function useEditor(): EditorTools {
  const tools = useContext(EditorContext);
  if (!tools) throw new Error("This only works inside the page editor.");
  return tools;
}

/** The editor's one list of the site's own pages, for every link field. */
export const ADDRESS_LIST = "editor-addresses";
