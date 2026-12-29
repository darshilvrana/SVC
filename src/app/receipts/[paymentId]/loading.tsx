import { Skeleton } from "@/components/ui/primitives";

export default function ReceiptLoading() {
  return (
    <div className="mx-auto max-w-2xl space-y-4 p-4 sm:p-6 animate-svc-fade">
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-10 w-24 rounded-full" />
        <Skeleton className="h-10 w-40 rounded-xl" />
      </div>
      <Skeleton className="h-[460px] w-full rounded-2xl" />
    </div>
  );
}
