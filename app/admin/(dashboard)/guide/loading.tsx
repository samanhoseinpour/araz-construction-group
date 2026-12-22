import { Skeleton } from "@/components/ui/skeleton";

/** Mirrors the Guide: title, lead, then parts of a few lines each. */
export default function GuideLoading() {
  return (
    <div>
      <Skeleton className="h-10 w-40" />
      <Skeleton className="mt-3 h-6 w-full max-w-prose" />
      {[0, 1, 2].map((part) => (
        <div key={part} className="mt-10 max-w-[68ch]">
          <Skeleton className="mb-4 h-7 w-56" />
          <Skeleton className="h-36 w-full" />
        </div>
      ))}
    </div>
  );
}
