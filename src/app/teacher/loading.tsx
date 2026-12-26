import { Skeleton } from "@/components/ui/primitives";

export default function TeacherLoading() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 animate-svc-fade">
      <div className="flex flex-col items-center space-y-2 pb-4 border-b border-[#E2E8F0]/70">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <div className="grid grid-cols-2 gap-3.5 sm:gap-4 lg:grid-cols-4">
        <Skeleton className="h-28 rounded-2xl" />
        <Skeleton className="h-28 rounded-2xl" />
        <Skeleton className="h-28 rounded-2xl" />
        <Skeleton className="h-28 rounded-2xl" />
      </div>
      <Skeleton className="h-56 rounded-2xl" />
    </div>
  );
}
