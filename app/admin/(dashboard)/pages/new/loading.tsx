import { Skeleton } from "@/components/ui/skeleton";

/** Mirrors the New page form: title, chips, then two fields and a button. */
export default function NewPageLoading() {
  return (
    <div className="max-w-2xl">
      <Skeleton className="h-10 w-48" />
      <Skeleton className="mt-8 h-5 w-64" />
      <Skeleton className="mt-3 h-9 w-full max-w-lg rounded-full pointer-coarse:h-11" />
      <Skeleton className="mt-16 h-8 w-full pointer-coarse:h-11" />
      <Skeleton className="mt-20 h-8 w-full pointer-coarse:h-11" />
      <Skeleton className="mt-16 h-9 w-32 rounded-full pointer-coarse:h-11" />
    </div>
  );
}
