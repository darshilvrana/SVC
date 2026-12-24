"use client";

import React, { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { Button, Card, Input, PageHeader } from "@/components/ui/primitives";

type Entry = { en: string; gu: string; hi: string };

const KEYS = [
  "heroTitle",
  "heroSubtitle",
  "aboutIntro",
  "contactPhone",
  "contactEmail",
  "contactAddress",
  "officeTimings",
  "mapsUrl",
  "whatsappUrl",
] as const;

export function AdminWebsiteManager() {
  const { t } = useI18n();
  const { notify } = useToast();
  const [saving, setSaving] = useState(false);

  const [entries, setEntries] = useState<Record<string, Entry>>(() =>
    Object.fromEntries(KEYS.map((k) => [k, { en: "", gu: "", hi: "" }]))
  );

  useEffect(() => {
    fetch("/api/admin/website")
      .then((r) => r.json())
      .then((d) => {
        if (d.entries) {
          setEntries((prev) => ({ ...prev, ...d.entries }));
        }
      })
      .catch(() => {});
  }, []);

  const labels: Record<(typeof KEYS)[number], string> = {
    heroTitle: t.pub.adminCms.heroTitle,
    heroSubtitle: t.pub.adminCms.heroSubtitle,
    aboutIntro: t.pub.adminCms.aboutIntro,
    contactPhone: t.pub.adminCms.contactPhone,
    contactEmail: t.pub.adminCms.contactEmail,
    contactAddress: t.pub.adminCms.contactAddress,
    officeTimings: t.pub.adminCms.officeTimings,
    mapsUrl: t.pub.adminCms.mapsUrl,
    whatsappUrl: t.pub.adminCms.whatsappUrl,
  };

  const singleLineKeys = new Set(["contactPhone", "contactEmail", "mapsUrl", "whatsappUrl"]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/website", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entries }),
      });
      if (!res.ok) throw new Error();
      notify(t.p2.updatedSuccess, "success");
    } catch {
      notify(t.p2.actionFailed, "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSave} className="space-y-5">
      <PageHeader
        title={t.pub.adminCms.title}
        subtitle={t.pub.adminCms.subtitle}
        action={
          <Button type="submit" variant="gold" loading={saving}>
            <Save className="h-4 w-4" />
            <span>{t.pub.adminCms.saveContent}</span>
          </Button>
        }
      />

      {KEYS.map((key) => {
        const val = entries[key] ?? { en: "", gu: "", hi: "" };
        const isSingle = singleLineKeys.has(key);
        return (
          <Card key={key} className="space-y-3">
            <h2 className="text-sm font-bold text-[#0B1B5B]">{labels[key]}</h2>
            <div className={isSingle ? "grid grid-cols-1" : "grid grid-cols-1 gap-3 md:grid-cols-3"}>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#64748B]">English</label>
                <Input
                  value={val.en}
                  onChange={(e) =>
                    setEntries((prev) => ({ ...prev, [key]: { ...val, en: e.target.value } }))
                  }
                />
              </div>
              {!isSingle && (
                <>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#64748B]">ગુજરાતી</label>
                    <Input
                      value={val.gu}
                      onChange={(e) =>
                        setEntries((prev) => ({ ...prev, [key]: { ...val, gu: e.target.value } }))
                      }
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#64748B]">हिन्दी</label>
                    <Input
                      value={val.hi}
                      onChange={(e) =>
                        setEntries((prev) => ({ ...prev, [key]: { ...val, hi: e.target.value } }))
                      }
                    />
                  </div>
                </>
              )}
            </div>
          </Card>
        );
      })}
    </form>
  );
}
