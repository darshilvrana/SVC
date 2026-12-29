"use client";

import React from "react";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/primitives";
import { triggerPrint } from "@/lib/print";

export function PrintButton({
  label = "Print / Save as PDF",
  jobName,
  className = "",
}: {
  label?: string;
  jobName?: string;
  className?: string;
}) {
  return (
    <Button
      variant="gold"
      onClick={() => triggerPrint(jobName || (typeof document !== "undefined" ? document.title : "SVC Document"))}
      className={`print:hidden ${className}`.trim()}
    >
      <Printer className="h-4 w-4" aria-hidden="true" />
      <span>{label}</span>
    </Button>
  );
}
