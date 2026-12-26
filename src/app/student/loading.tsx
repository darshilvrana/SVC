import { Skeleton } from "@/components/ui/primitives";

export default function StudentLoading() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 animate-svc-fade">
      <Skeleton className="h-40 rounded-3xl" />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Skeleton className="h-48 rounded-2xl lg:col-span-2" />
        <Skeleton className="h-48 rounded-2xl" />
      </div>
      <Skeleton className="h-56 rounded-2xl" />
    </div>
  );
}
