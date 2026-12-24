import { SvcMark } from "@/components/brand/SvcLogo";

export default function Loading() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[#F8FAFC] p-6">
      <div className="animate-svc-pulse-soft mb-4">
        <SvcMark size={64} />
      </div>
      <div className="h-1.5 w-36 overflow-hidden rounded-full bg-[#E0E7FF]">
        <div className="h-full w-1/2 animate-pulse rounded-full bg-[#F4B400]" />
      </div>
      <p className="mt-3 text-xs font-semibold tracking-wide text-[#0B1B5B]">
        SVC • Learn • Grow • Excel
      </p>
    </div>
  );
}
