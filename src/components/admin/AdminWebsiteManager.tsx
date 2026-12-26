"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Save,
  Sparkles,
  Info,
  Phone,
  Mail,
  MapPin,
  Clock,
  MessageCircle,
  ExternalLink,
  Copy,
  CheckCircle2,
  RotateCcw,
  Eye,
  Globe,
  AlertCircle,
} from "lucide-react";
import type { Locale } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { Badge, Button, Card, Input, PageHeader, Skeleton } from "@/components/ui/primitives";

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

type ContentKey = (typeof KEYS)[number];
type SectionTab = "all" | "hero" | "about" | "contact" | "links";

const EMPTY_ENTRIES: Record<ContentKey, Entry> = {
  heroTitle: { en: "", gu: "", hi: "" },
  heroSubtitle: { en: "", gu: "", hi: "" },
  aboutIntro: { en: "", gu: "", hi: "" },
  contactPhone: { en: "", gu: "", hi: "" },
  contactEmail: { en: "", gu: "", hi: "" },
  contactAddress: { en: "", gu: "", hi: "" },
  officeTimings: { en: "", gu: "", hi: "" },
  mapsUrl: { en: "", gu: "", hi: "" },
  whatsappUrl: { en: "", gu: "", hi: "" },
};

const FIELD_META: Record<
  ContentKey,
  {
    section: Exclude<SectionTab, "all">;
    single?: boolean;
    multiline?: boolean;
    icon: React.ComponentType<{ className?: string }>;
    tone: string;
    helper: string;
    placeholder: string;
    inputType?: string;
  }
> = {
  heroTitle: {
    section: "hero",
    icon: Sparkles,
    tone: "bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]",
    helper: "Main headline displayed at the top of the public homepage.",
    placeholder: "Building Strong Foundations for Academic Excellence",
  },
  heroSubtitle: {
    section: "hero",
    multiline: true,
    icon: Sparkles,
    tone: "bg-[#E0E7FF] text-[#0B1B5B] border-[#C7D2FE]",
    helper: "Supporting description displayed right below the homepage headline.",
    placeholder:
      "Structured, concept-focused coaching for School Education (Std 1–12), College Commerce, and Diploma courses.",
  },
  aboutIntro: {
    section: "about",
    multiline: true,
    icon: Info,
    tone: "bg-[#EDE9FE] text-[#6D28D9] border-[#DDD6FE]",
    helper: "Introduction paragraph displayed at the top of the About SVC page.",
    placeholder:
      "Shree Vidhya Coaching Classes (SVC) provides organized, supportive coaching across school, commerce, and diploma education.",
  },
  contactPhone: {
    section: "contact",
    single: true,
    icon: Phone,
    tone: "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]",
    helper: "Official inquiry phone number shown on Contact page and footer.",
    placeholder: "+91 98765 43210",
    inputType: "tel",
  },
  contactEmail: {
    section: "contact",
    single: true,
    icon: Mail,
    tone: "bg-[#E0E7FF] text-[#0B1B5B] border-[#C7D2FE]",
    helper: "Official institute email address shown on Contact page and footer.",
    placeholder: "contact@shreevidhya.in",
    inputType: "email",
  },
  contactAddress: {
    section: "contact",
    multiline: true,
    icon: MapPin,
    tone: "bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]",
    helper: "Full branch address displayed on the public Contact page.",
    placeholder: "Gopipura Main Road, Surat, Gujarat",
  },
  officeTimings: {
    section: "contact",
    icon: Clock,
    tone: "bg-[#EDE9FE] text-[#6D28D9] border-[#DDD6FE]",
    helper: "Visiting hours displayed on the public Contact page.",
    placeholder: "Mon – Sat: 8:00 AM – 8:00 PM",
  },
  mapsUrl: {
    section: "links",
    single: true,
    icon: MapPin,
    tone: "bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]",
    helper: "Shareable Google Maps link for the 'Open in Google Maps' button.",
    placeholder: "https://maps.google.com/?q=...",
    inputType: "url",
  },
  whatsappUrl: {
    section: "links",
    single: true,
    icon: MessageCircle,
    tone: "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]",
    helper: "Direct WhatsApp link for the 'Chat on WhatsApp' button.",
    placeholder: "https://wa.me/919876543210",
    inputType: "url",
  },
};

function isValidHttpsUrl(raw: string): boolean {
  try {
    const u = new URL(raw.trim());
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

export function AdminWebsiteManager() {
  const { t } = useI18n();
  const { notify } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<SectionTab>("all");
  const [previewLocale, setPreviewLocale] = useState<Locale>("en");

  const [entries, setEntries] = useState<Record<ContentKey, Entry>>(EMPTY_ENTRIES);
  const [savedSnapshot, setSavedSnapshot] = useState<string>(JSON.stringify(EMPTY_ENTRIES));

  useEffect(() => {
    let active = true;
    fetch("/api/admin/website")
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        const merged: Record<ContentKey, Entry> = { ...EMPTY_ENTRIES };
        if (d.entries) {
          for (const k of KEYS) {
            if (d.entries[k]) {
              merged[k] = {
                en: d.entries[k].en ?? "",
                gu: d.entries[k].gu ?? "",
                hi: d.entries[k].hi ?? "",
              };
            }
          }
        }
        setEntries(merged);
        setSavedSnapshot(JSON.stringify(merged));
      })
      .catch(() => {
        if (active) notify(t.p2.actionFailed, "error");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const labels: Record<ContentKey, string> = {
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

  const isDirty = useMemo(
    () => JSON.stringify(entries) !== savedSnapshot,
    [entries, savedSnapshot]
  );

  const configuredCount = useMemo(
    () => KEYS.filter((k) => entries[k].en.trim().length > 0).length,
    [entries]
  );

  const completionPercent = Math.round((configuredCount / KEYS.length) * 100);

  const visibleKeys = useMemo(
    () =>
      activeTab === "all"
        ? KEYS
        : KEYS.filter((k) => FIELD_META[k].section === activeTab),
    [activeTab]
  );

  function updateField(key: ContentKey, lang: Locale, value: string) {
    setEntries((prev) => ({
      ...prev,
      [key]: { ...prev[key], [lang]: value },
    }));
  }

  function copyEnToEmpty(key: ContentKey) {
    const val = entries[key];
    if (!val.en.trim()) return;
    setEntries((prev) => ({
      ...prev,
      [key]: {
        en: val.en,
        gu: val.gu.trim() ? val.gu : val.en,
        hi: val.hi.trim() ? val.hi : val.en,
      },
    }));
    notify("Copied English text into empty Gujarati/Hindi fields.", "success");
  }

  function handleDiscard() {
    setEntries(JSON.parse(savedSnapshot) as Record<ContentKey, Entry>);
    notify("Unsaved changes discarded.", "info");
  }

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
      setSavedSnapshot(JSON.stringify(entries));
      notify(t.p2.updatedSuccess, "success");
    } catch {
      notify(t.p2.actionFailed, "error");
    } finally {
      setSaving(false);
    }
  }

  const tabs: { id: SectionTab; label: string }[] = [
    { id: "all", label: "All Sections" },
    { id: "hero", label: "Homepage Hero" },
    { id: "about", label: "About SVC" },
    { id: "contact", label: "Contact & Timings" },
    { id: "links", label: "Maps & WhatsApp" },
  ];

  const previewTitle =
    entries.heroTitle[previewLocale]?.trim() ||
    entries.heroTitle.en.trim() ||
    t.pub.hero.defaultTitle;
  const previewSubtitle =
    entries.heroSubtitle[previewLocale]?.trim() ||
    entries.heroSubtitle.en.trim() ||
    t.pub.hero.defaultSubtitle;

  return (
    <form onSubmit={handleSave} className="space-y-6 pb-20">
      <PageHeader
        title={t.pub.adminCms.title}
        subtitle={t.pub.adminCms.subtitle}
        action={
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <a
              href="https://svc-three.vercel.app/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-bold text-[#0B1B5B] shadow-xs transition-all hover:border-[#0B1B5B]/35 hover:bg-[#F8FAFC] svc-focus"
            >
              <Globe className="h-4 w-4 text-[#0B1B5B]" aria-hidden="true" />
              <span>View Live Site</span>
              <ExternalLink className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
            </a>
            <Button type="submit" variant="gold" loading={saving}>
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>{saving ? t.common.saving : t.pub.adminCms.saveContent}</span>
            </Button>
          </div>
        }
      />

      {/* Completion & Status Overview Card */}
      <Card accent="gold">
        <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:justify-between sm:text-left">
          <div className="flex flex-col items-center gap-2 sm:flex-row sm:gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0B1B5B] to-[#1D4ED8] text-[#F4B400] shadow-sm">
              <Globe className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                <h2 className="text-base font-extrabold text-[#0B1B5B]">
                  Website Content Readiness
                </h2>
                {isDirty ? (
                  <Badge variant="warning">
                    <AlertCircle className="h-3 w-3" aria-hidden="true" />
                    Unsaved Changes
                  </Badge>
                ) : (
                  <Badge variant="success">
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    All Saved
                  </Badge>
                )}
              </div>
              <p className="mt-0.5 text-xs text-[#64748B]">
                <strong className="text-[#0B1B5B] tabular-nums">
                  {configuredCount} of {KEYS.length}
                </strong>{" "}
                sections configured in English. Empty fields gracefully fall back to default SVC text.
              </p>
            </div>
          </div>

          <div className="w-full max-w-[200px] space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold">
              <span className="text-[#64748B]">Completion</span>
              <span className="text-[#0B1B5B] tabular-nums">{completionPercent}%</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#0B1B5B] via-[#2563EB] to-[#F4B400] transition-all duration-500"
                style={{ width: `${completionPercent}%` }}
              />
            </div>
          </div>
        </div>
      </Card>

      {/* Section Filter Tabs */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "min-h-[38px] rounded-full border px-4 py-1.5 text-xs font-bold transition-all cursor-pointer svc-focus",
                active
                  ? "border-[#0B1B5B] bg-[#0B1B5B] text-white shadow-sm"
                  : "border-[#E2E8F0] bg-white text-[#475569] hover:border-[#0B1B5B]/35 hover:text-[#0B1B5B]"
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Live Hero Preview (shown on All or Hero tab) */}
      {(activeTab === "all" || activeTab === "hero") && (
        <div className="relative overflow-hidden rounded-3xl border border-[#F4B400]/30 bg-svc-gradient-deep p-6 text-center text-white shadow-[0_18px_40px_-16px_rgba(11,27,91,0.5)]">
          <span
            className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#F4B400]/80 to-transparent"
            aria-hidden="true"
          />
          <div className="relative z-10 mb-4 flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-bold text-[#FDE68A]">
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              Live Homepage Hero Preview
            </span>
            <div className="inline-flex rounded-full border border-white/15 bg-white/8 p-0.5 text-[10px] font-bold">
              {(["en", "gu", "hi"] as Locale[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setPreviewLocale(code)}
                  className={cn(
                    "rounded-full px-2.5 py-1 transition-colors cursor-pointer",
                    previewLocale === code
                      ? "bg-[#F4B400] text-[#0B1B5B]"
                      : "text-[#E0E7FF] hover:text-white"
                  )}
                >
                  {code === "en" ? "EN" : code === "gu" ? "ગુજ" : "हिं"}
                </button>
              ))}
            </div>
          </div>
          <h3 className="relative z-10 mx-auto max-w-2xl text-xl font-extrabold tracking-tight leading-snug sm:text-2xl">
            {previewTitle}
          </h3>
          <p className="relative z-10 mx-auto mt-2 max-w-xl text-xs leading-relaxed text-[#E0E7FF]/85 sm:text-sm">
            {previewSubtitle}
          </p>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="space-y-3">
              <Skeleton className="h-5 w-44 mx-auto" />
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <Skeleton className="h-11 w-full" />
                <Skeleton className="h-11 w-full" />
                <Skeleton className="h-11 w-full" />
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <div className="space-y-5">
          {visibleKeys.map((key) => {
            const val = entries[key] ?? { en: "", gu: "", hi: "" };
            const meta = FIELD_META[key];
            const Icon = meta.icon;
            const isSingle = Boolean(meta.single);
            const isConfigured = val.en.trim().length > 0;
            const isUrlField = key === "mapsUrl" || key === "whatsappUrl";
            const validUrl = isUrlField && isValidHttpsUrl(val.en);

            return (
              <Card key={key} className="space-y-4">
                {/* Centered Card Header */}
                <div className="flex flex-col items-center gap-2 text-center border-b border-[#E2E8F0]/80 pb-3.5">
                  <div
                    className={cn(
                      "flex h-10 w-10 items-center justify-center rounded-2xl border shadow-xs",
                      meta.tone
                    )}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <h2 className="text-base font-extrabold tracking-tight text-[#0B1B5B]">
                      {labels[key]}
                    </h2>
                    <Badge variant={isConfigured ? "success" : "neutral"}>
                      {isConfigured ? "Configured" : "Default"}
                    </Badge>
                  </div>
                  <p className="max-w-lg text-xs text-[#64748B]">{meta.helper}</p>

                  <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
                    {!isSingle && isConfigured && (
                      <button
                        type="button"
                        onClick={() => copyEnToEmpty(key)}
                        className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 text-[11px] font-semibold text-[#475569] transition-colors hover:border-[#0B1B5B]/30 hover:text-[#0B1B5B] cursor-pointer"
                      >
                        <Copy className="h-3 w-3" aria-hidden="true" />
                        <span>Copy EN to Empty GU/HI</span>
                      </button>
                    )}
                    {validUrl && (
                      <a
                        href={val.en.trim()}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-1 text-[11px] font-semibold text-[#1D4ED8] transition-colors hover:bg-[#DBEAFE]"
                      >
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        <span>Test Link</span>
                      </a>
                    )}
                  </div>
                </div>

                {/* Fields */}
                <div
                  className={cn(
                    "grid grid-cols-1 gap-4",
                    isSingle ? "mx-auto max-w-xl" : "md:grid-cols-3"
                  )}
                >
                  {(isSingle ? (["en"] as Locale[]) : (["en", "gu", "hi"] as Locale[])).map(
                    (lang) => {
                      const langLabel =
                        lang === "en" ? "English" : lang === "gu" ? "ગુજરાતી (Gujarati)" : "हिन्दी (Hindi)";
                      const fieldVal = val[lang] ?? "";
                      return (
                        <div key={lang} className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <label className="text-[11px] font-bold text-[#334155]">
                              {isSingle ? labels[key] : langLabel}
                            </label>
                            {meta.multiline && (
                              <span className="text-[10px] font-medium text-[#94A3B8] tabular-nums">
                                {fieldVal.length}/1000
                              </span>
                            )}
                          </div>
                          {meta.multiline ? (
                            <textarea
                              rows={3}
                              maxLength={1000}
                              value={fieldVal}
                              placeholder={lang === "en" ? meta.placeholder : undefined}
                              onChange={(e) => updateField(key, lang, e.target.value)}
                              className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] transition-colors outline-none focus:border-[#0B1B5B] focus:ring-2 focus:ring-[#E0E7FF] resize-y"
                            />
                          ) : (
                            <Input
                              type={isSingle ? meta.inputType ?? "text" : "text"}
                              maxLength={1000}
                              value={fieldVal}
                              placeholder={lang === "en" ? meta.placeholder : undefined}
                              onChange={(e) => updateField(key, lang, e.target.value)}
                            />
                          )}
                        </div>
                      );
                    }
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Sticky Unsaved Changes Bar */}
      {isDirty && (
        <div className="fixed bottom-20 left-4 right-4 z-40 mx-auto flex max-w-2xl flex-col items-center justify-between gap-2.5 rounded-2xl border border-[#F4B400]/50 bg-[#0B1B5B]/95 px-4 py-3 text-white shadow-[0_18px_40px_-10px_rgba(11,27,91,0.55)] backdrop-blur-md sm:bottom-6 sm:flex-row">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#FDE68A]">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>You Have Unsaved Website Changes</span>
          </div>
          <div className="flex w-full items-center justify-center gap-2 sm:w-auto">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={handleDiscard}
              className="text-white hover:bg-white/15 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Discard</span>
            </Button>
            <Button type="submit" size="sm" variant="gold" loading={saving}>
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{saving ? t.common.saving : "Save Changes"}</span>
            </Button>
          </div>
        </div>
      )}
    </form>
  );
}
