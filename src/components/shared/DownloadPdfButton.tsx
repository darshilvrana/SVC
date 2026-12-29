"use client";

import React, { useState } from "react";
import { Download } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { Button } from "@/components/ui/primitives";

export function DownloadPdfButton({
  pdfUrl,
  filename,
  className = "",
}: {
  pdfUrl: string;
  filename: string;
  className?: string;
}) {
  const { t } = useI18n();
  const { notify } = useToast();
  const [downloading, setDownloading] = useState(false);

  async function handleDownload() {
    if (downloading) return;
    setDownloading(true);
    try {
      const res = await fetch(pdfUrl, { method: "GET", cache: "no-store" });
      if (!res.ok) {
        notify("Unable to generate receipt PDF. Please try again.", "error");
        return;
      }
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 10_000);
      notify("Receipt PDF downloaded.", "success");
    } catch {
      notify(t.auth.errors.networkError, "error");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <Button
      type="button"
      variant="primary"
      loading={downloading}
      onClick={() => void handleDownload()}
      className={`print:hidden ${className}`.trim()}
    >
      <Download className="h-4 w-4" aria-hidden="true" />
      <span>{downloading ? t.admission.downloadingPdf : t.admission.downloadPdf}</span>
    </Button>
  );
}
