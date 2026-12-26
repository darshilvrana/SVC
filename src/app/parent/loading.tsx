import { Skeleton } from "@/components/ui/primitives";

export default function ParentLoading() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 animate-svc-fade">
      <Skeleton className="h-36 rounded-3xl" />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <Skeleton className="h-64 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    </div>
  );
}
