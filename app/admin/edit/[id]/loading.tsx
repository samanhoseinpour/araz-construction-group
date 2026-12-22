import { Skeleton } from "@/components/ui/skeleton";

/** Mirrors the editor: bar on top, sections on the left, the live page. */
export default function EditLoading() {
  return (
    <div className="flex flex-1 flex-col lg:h-svh lg:flex-none">
      <div className="flex shrink-0 flex-wrap items-center gap-x-3 border-b border-border px-4 pt-3 md:px-6">
        <Skeleton className="h-7 w-20 rounded-full pointer-coarse:h-11" />
        <div className="min-w-0 flex-1 space-y-1.5">
          <Skeleton className="h-4 w-40 max-w-full" />
          <Skeleton className="h-4 w-52 max-w-full" />
        </div>
        <Skeleton className="h-7 w-20 rounded-full pointer-coarse:h-11" />
        <Skeleton className="h-7 w-20 rounded-full pointer-coarse:h-11" />
        <div className="flex h-10 basis-full items-center">
          <Skeleton className="h-4 w-24" />
        </div>
      </div>
      <div className="lg:grid lg:min-h-0 lg:flex-1 lg:grid-cols-[26rem_minmax(0,1fr)]">
        <div className="lg:border-r lg:border-border">
          <div className="flex h-12 items-center gap-5 border-b border-border px-4 md:px-6">
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-14" />
          </div>
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="border-b border-border px-4 py-4 md:px-6">
              <Skeleton className="h-4 w-2/3" />
            </div>
          ))}
        </div>
        <div className="h-[80svh] bg-muted lg:h-auto" />
      </div>
    </div>
  );
}
