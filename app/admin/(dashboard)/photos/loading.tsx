import { Skeleton } from "@/components/ui/skeleton";

/** Mirrors the Photos page: title, upload field, search, then photo rows. */
export default function PhotosLoading() {
  return (
    <div>
      <Skeleton className="h-10 w-40" />
      <Skeleton className="mt-3 h-5 w-full max-w-prose" />
      <Skeleton className="mt-8 h-24 w-full max-w-md" />
      <Skeleton className="mt-8 h-8 w-full max-w-md pointer-coarse:h-11" />
      <Skeleton className="mt-8 h-8 w-48" />
      {Array.from({ length: 4 }, (_, i) => (
        <div
          key={i}
          className="flex flex-col gap-4 border-b border-border py-5 sm:flex-row"
        >
          <Skeleton className="aspect-4/3 w-40 shrink-0 rounded-lg" />
          <Skeleton className="h-24 w-full max-w-xl" />
        </div>
      ))}
    </div>
  );
}
