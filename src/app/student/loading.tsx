import { Skeleton } from "@/components/ui/primitives";

export default function StudentLoading() {
  return (
    <div className="space-y-6 animate-svc-fade">
      <Skeleton className="h-36 rounded-2xl" />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Skeleton className="h-44 rounded-2xl lg:col-span-2" />
        <Skeleton className="h-44 rounded-2xl" />
      </div>
      <Skeleton className="h-56 rounded-2xl" />
    </div>
  );
}
