import { Skeleton } from "@/components/ui/skeleton";

/** Mirrors the Pages list: title and button, tabs, search, then rows. */
export default function PagesLoading() {
  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <Skeleton className="h-10 w-32" />
        <Skeleton className="h-8 w-24 rounded-full pointer-coarse:h-11" />
      </div>
      <Skeleton className="mt-3 h-5 w-full max-w-prose" />
      <div className="mt-4 flex items-center gap-x-5 border-b border-border py-3 sm:mt-6 sm:gap-x-6">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-5 w-14" />
        ))}
      </div>
      <Skeleton className="mt-6 h-8 w-full max-w-sm pointer-coarse:h-11" />
      <div className="mt-11">
        {Array.from({ length: 6 }, (_, i) => (
          <div
            key={i}
            className="space-y-2 border-b border-border py-3.5 sm:py-4"
          >
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-4 w-3/5" />
          </div>
        ))}
      </div>
    </div>
  );
}
