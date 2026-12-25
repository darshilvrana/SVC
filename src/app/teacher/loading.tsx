import { Skeleton } from "@/components/ui/primitives";

export default function TeacherLoading() {
  return (
    <div className="space-y-6 animate-svc-fade">
      <Skeleton className="h-28 rounded-2xl" />
      <Skeleton className="h-56 rounded-2xl" />
    </div>
  );
}
