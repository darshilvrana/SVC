import { Skeleton } from "@/components/ui/primitives";

export default function ReportCardLoading() {
  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 sm:p-6 animate-svc-fade">
      <div className="flex items-center justify-end gap-3">
        <Skeleton className="h-10 w-40 rounded-xl" />
      </div>
      <Skeleton className="h-[520px] w-full rounded-2xl" />
    </div>
  );
}
