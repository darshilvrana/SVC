"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Clock,
  FileText,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  ShieldAlert,
  Users,
  X,
} from "lucide-react";
import {
  SMS_CATEGORIES,
  SMS_LOCALES,
  SMS_STATUSES,
  calculateSmsSegments,
  currentMonthPeriodKey,
  estimateSmsCostInr,
  renderSmsTemplate,
  validateTemplatePlaceholders,
  type SmsCategory,
  type SmsLocale,
} from "@/lib/sms/core";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { Badge, Button, Card, EmptyState, Input, PageHeader } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { cn, formatDate } from "@/lib/utils";

interface OverviewData {
  schemaReady: boolean;
  providerStatus: "NOT_CONFIGURED";
  periodKey: string;
  settings: {
    smsEnabled: boolean;
    simulationMode: true;
    processingPaused: boolean;
    providerKey: "NOT_CONFIGURED";
    monthlyReminderEnabled: boolean;
    estimatedRateInr: number;
    maxRetries: number;
  };
  counts: {
    queued: number;
    processing: number;
    simulated: number;
    sent: number;
    delivered: number;
    failed: number;
    cancelled: number;
    skipped: number;
    retryable: number;
  };
  monthlySegments: number;
  monthlyEstimatedCostInr: number;
  lastReminderRun: {
    periodKey: string;
    status: string;
    eligibleCount: number;
    queuedCount: number;
    skippedCount: number;
    duplicateCount: number;
    executedAt: string;
  } | null;
}

interface SmsQueueItem {
  id: string;
  studentCode: string | null;
  recipientName: string;
  maskedPhone: string;
  category: string;
  locale: string;
  messageBody: string;
  charCount: number;
  segmentCount: number;
  estimatedCostInr: number;
  status: string;
  attemptCount: number;
  maxAttempts: number;
  failureReason: string | null;
  skipReason: string | null;
  providerMessageId: string | null;
  periodKey: string | null;
  processedAt: string | null;
  createdAt: string;
}

interface SmsAttempt {
  attemptNumber: number;
  providerKey: string;
  status: string;
  providerRef: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  createdAt: string;
}

interface SmsTemplateItem {
  id: string;
  code: string;
  name: string;
  category: SmsCategory;
  locale: SmsLocale;
  body: string;
  isActive: boolean;
  placeholders: string[];
  charCount: number;
  segmentCount: number;
  encoding: string;
}

interface ReminderPreview {
  periodKey: string;
  eligibleCount: number;
  queuedCount: number;
  skippedCount: number;
  duplicateCount: number;
  estimatedTotalSegments: number;
  estimatedTotalCostInr: number;
  ratePerSegmentInr: number;
  candidates: {
    studentUserId: string;
    studentCode: string;
    studentName: string;
    maskedPhone: string;
    pendingAmount: number;
    segmentCount: number;
    estimatedCostInr: number;
    eligible: boolean;
    skipReason: string | null;
    previewMessage: string;
  }[];
}

function statusBadgeVariant(status: string): "neutral" | "indigo" | "gold" | "success" | "warning" | "danger" {
  switch (status) {
    case "SIMULATED":
    case "DELIVERED":
    case "SENT":
      return "success";
    case "QUEUED":
    case "PROCESSING":
      return "indigo";
    case "FAILED":
      return "danger";
    case "SKIPPED":
    case "CANCELLED":
      return "warning";
    default:
      return "neutral";
  }
}

export function AdminSmsView() {
  const { t, locale } = useI18n();
  const { notify } = useToast();
  const sc = t.smsCenter;

  const [tab, setTab] = useState<"overview" | "queue" | "templates" | "reminders" | "settings">("overview");
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // Queue state
  const [queueItems, setQueueItems] = useState<SmsQueueItem[]>([]);
  const [attemptsMap, setAttemptsMap] = useState<Record<string, SmsAttempt[]>>({});
  const [queueStatus, setQueueStatus] = useState("");
  const [queueCategory, setQueueCategory] = useState("");
  const [queueSearch, setQueueSearch] = useState("");
  const [detailItem, setDetailItem] = useState<SmsQueueItem | null>(null);

  // Templates state
  const [templates, setTemplates] = useState<SmsTemplateItem[]>([]);
  const [tplModalOpen, setTplModalOpen] = useState(false);
  const [editingTpl, setEditingTpl] = useState<SmsTemplateItem | null>(null);
  const [tplCode, setTplCode] = useState("");
  const [tplName, setTplName] = useState("");
  const [tplCategory, setTplCategory] = useState<SmsCategory>("FEE_REMINDER");
  const [tplLocale, setTplLocale] = useState<SmsLocale>("en");
  const [tplBody, setTplBody] = useState("");
  const [tplActive, setTplActive] = useState(true);

  // Fee reminders state
  const [periodKey, setPeriodKey] = useState(currentMonthPeriodKey());
  const [reminderLocale, setReminderLocale] = useState<SmsLocale>("en");
  const [reminderPreview, setReminderPreview] = useState<ReminderPreview | null>(null);

  // Settings form state
  const [settingsForm, setSettingsForm] = useState({
    smsEnabled: false,
    processingPaused: false,
    monthlyReminderEnabled: false,
    estimatedRateInr: 0.2,
    maxRetries: 3,
  });

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/sms/overview", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as OverviewData;
      setOverview(data);
      if (data.settings) {
        setSettingsForm({
          smsEnabled: data.settings.smsEnabled,
          processingPaused: data.settings.processingPaused,
          monthlyReminderEnabled: data.settings.monthlyReminderEnabled,
          estimatedRateInr: data.settings.estimatedRateInr,
          maxRetries: data.settings.maxRetries,
        });
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const loadQueue = useCallback(async () => {
    const qs = new URLSearchParams();
    if (queueStatus) qs.set("status", queueStatus);
    if (queueCategory) qs.set("category", queueCategory);
    if (queueSearch.trim()) qs.set("q", queueSearch.trim());
    const res = await fetch(`/api/admin/sms/queue?${qs.toString()}`, { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    setQueueItems(data.items ?? []);
    setAttemptsMap(data.attempts ?? {});
  }, [queueStatus, queueCategory, queueSearch]);

  const loadTemplates = useCallback(async () => {
    const res = await fetch("/api/admin/sms/templates", { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    setTemplates(data.items ?? []);
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (tab === "queue") void loadQueue();
    if (tab === "templates") void loadTemplates();
  }, [tab, loadQueue, loadTemplates]);

  async function runQueueAction(
    action: "PROCESS_BATCH" | "RETRY" | "CANCEL" | "PAUSE" | "RESUME",
    messageId?: string
  ) {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/sms/queue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, messageId, limit: 25 }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(data.error || sc.labels.actionFailed, "error");
        return;
      }
      if (action === "PROCESS_BATCH") {
        notify(`Simulated: ${data.simulated ?? 0}, Failed: ${data.failed ?? 0}`, "success");
      } else {
        notify(sc.labels.saved, "success");
      }
      void loadOverview();
      void loadQueue();
    } finally {
      setBusy(false);
    }
  }

  async function runFeeReminder(mode: "preview" | "prepare") {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/sms/fee-reminders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, periodKey, locale: reminderLocale }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(data.error || sc.labels.actionFailed, "error");
        return;
      }
      setReminderPreview(data as ReminderPreview);
      if (mode === "prepare") {
        notify(
          `Queued ${data.queuedCount ?? 0} reminder(s) for simulation (skipped ${data.skippedCount ?? 0}, deduped ${data.duplicateCount ?? 0}).`,
          "success"
        );
        void loadOverview();
      }
    } finally {
      setBusy(false);
    }
  }

  async function saveTemplate() {
    if (busy) return;
    const check = validateTemplatePlaceholders(tplBody);
    if (!check.valid) {
      notify(`Invalid placeholders: ${check.invalidPlaceholders.join(", ")}`, "error");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/admin/sms/templates", {
        method: editingTpl ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          editingTpl
            ? {
                id: editingTpl.id,
                name: tplName.trim(),
                category: tplCategory,
                locale: tplLocale,
                body: tplBody.trim(),
                isActive: tplActive,
              }
            : {
                code: tplCode.trim().toUpperCase(),
                name: tplName.trim(),
                category: tplCategory,
                locale: tplLocale,
                body: tplBody.trim(),
                isActive: tplActive,
              }
        ),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(data.error || sc.labels.actionFailed, "error");
        return;
      }
      notify(sc.labels.saved, "success");
      setTplModalOpen(false);
      void loadTemplates();
    } finally {
      setBusy(false);
    }
  }

  async function saveSettings() {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/sms/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settingsForm),
      });
      if (!res.ok) {
        notify(sc.labels.actionFailed, "error");
        return;
      }
      notify(sc.labels.saved, "success");
      void loadOverview();
    } finally {
      setBusy(false);
    }
  }

  const tplPreview = useMemo(() => {
    const rendered = renderSmsTemplate(tplBody, {
      student_name: "Student Name",
      amount: "Rs. 4,500",
      message: "Classes resume Monday at 5:15 PM.",
      month: periodKey,
      school_name: "Shree Vidhya Coaching Classes",
      due_date: "10th",
    });
    const seg = calculateSmsSegments(rendered);
    return {
      rendered,
      seg,
      cost: estimateSmsCostInr(seg.segmentCount, settingsForm.estimatedRateInr),
    };
  }, [tplBody, periodKey, settingsForm.estimatedRateInr]);

  return (
    <div className="space-y-5">
      <PageHeader
        title={sc.title}
        subtitle={sc.subtitle}
        badge={<Badge variant="warning">NOT_CONFIGURED</Badge>}
        action={
          <Button variant="outline" size="sm" onClick={() => void loadOverview()}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{sc.actions.refresh}</span>
          </Button>
        }
      />

      {/* Hard Simulation-Only Safety Banner */}
      <div className="rounded-2xl border border-[#F4B400]/60 bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E] flex items-start gap-2.5">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" aria-hidden="true" />
        <div>
          <p className="font-extrabold text-[#0B1B5B]">{sc.simBannerTitle}</p>
          <p className="mt-0.5">{sc.simBannerBody}</p>
        </div>
      </div>

      {overview && !overview.schemaReady && (
        <div className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B] flex items-start gap-2.5">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" aria-hidden="true" />
          <p className="font-semibold">{sc.migrationPending}</p>
        </div>
      )}

      {/* Zero-scroll Segmented Tabs */}
      <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[#E2E8F0] bg-[#F1F5F9]/90 p-1.5 sm:inline-flex sm:w-auto sm:flex-wrap">
        {(
          [
            { key: "overview", label: sc.tabs.overview, icon: BarChart3 },
            { key: "queue", label: sc.tabs.queue, icon: Clock },
            { key: "templates", label: sc.tabs.templates, icon: FileText },
            { key: "reminders", label: sc.tabs.feeReminders, icon: Users },
            { key: "settings", label: sc.tabs.settings, icon: Settings },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={cn(
                "inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-all cursor-pointer svc-focus sm:px-4",
                active
                  ? "bg-[#0B1B5B] text-white shadow-xs"
                  : "text-[#475569] hover:bg-white/80 hover:text-[#0B1B5B]"
              )}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* ==================== OVERVIEW ==================== */}
      {tab === "overview" && (
        <div className="space-y-4">
          {loading && !overview ? (
            <div className="h-36 rounded-2xl border border-[#E2E8F0] bg-white animate-pulse" />
          ) : overview ? (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: sc.stats.queued, val: overview.counts.queued, color: "text-[#0B1B5B]" },
                  { label: sc.stats.simulated, val: overview.counts.simulated, color: "text-[#047857]" },
                  { label: sc.stats.sent, val: overview.counts.sent, color: "text-[#64748B]" },
                  { label: sc.stats.delivered, val: overview.counts.delivered, color: "text-[#64748B]" },
                  { label: sc.stats.failed, val: overview.counts.failed, color: "text-[#DC2626]" },
                  { label: sc.stats.cancelled, val: overview.counts.cancelled, color: "text-[#B45309]" },
                  { label: sc.stats.skipped, val: overview.counts.skipped, color: "text-[#475569]" },
                  { label: sc.stats.retryable, val: overview.counts.retryable, color: "text-[#0B1B5B]" },
                ].map((stat) => (
                  <Card key={stat.label} className="p-3.5 sm:p-4">
                    <p className="text-[11px] font-semibold text-[#64748B]">{stat.label}</p>
                    <p className={cn("mt-1 text-xl font-extrabold tabular-nums", stat.color)}>
                      {stat.val}
                    </p>
                  </Card>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Card accent="indigo" className="p-4">
                  <p className="text-[11px] font-semibold text-[#64748B]">{sc.stats.providerStatus}</p>
                  <p className="mt-1 text-sm font-extrabold text-[#B45309]">NOT_CONFIGURED</p>
                </Card>
                <Card className="p-4">
                  <p className="text-[11px] font-semibold text-[#64748B]">{sc.stats.estSegments}</p>
                  <p className="mt-1 text-lg font-extrabold text-[#0B1B5B] tabular-nums">
                    {overview.monthlySegments}
                  </p>
                </Card>
                <Card accent="gold" className="p-4 bg-[#FFFBEB]/60 border-[#FDE68A]">
                  <p className="text-[11px] font-semibold text-[#92400E]">{sc.stats.estCost}</p>
                  <p className="mt-1 text-lg font-extrabold text-[#B45309] tabular-nums">
                    ₹{overview.monthlyEstimatedCostInr.toFixed(2)}
                  </p>
                </Card>
              </div>

              <Card className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-[#475569]">
                  <p className="font-bold text-[#0B1B5B]">{sc.labels.lastRun}</p>
                  <p className="mt-0.5">
                    {overview.lastReminderRun
                      ? `${overview.lastReminderRun.periodKey} • ${sc.labels.eligibleCount}: ${overview.lastReminderRun.eligibleCount} • ${sc.stats.queued}: ${overview.lastReminderRun.queuedCount} • ${sc.labels.skippedCount}: ${overview.lastReminderRun.skippedCount}`
                      : sc.labels.neverRun}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!overview.schemaReady || busy}
                    onClick={() =>
                      void runQueueAction(overview.settings.processingPaused ? "RESUME" : "PAUSE")
                    }
                  >
                    {overview.settings.processingPaused ? (
                      <>
                        <Play className="h-3.5 w-3.5" />
                        <span>{sc.actions.resumeQueue}</span>
                      </>
                    ) : (
                      <>
                        <Pause className="h-3.5 w-3.5" />
                        <span>{sc.actions.pauseQueue}</span>
                      </>
                    )}
                  </Button>
                  <Button
                    variant="gold"
                    size="sm"
                    loading={busy}
                    disabled={!overview.schemaReady || overview.settings.processingPaused}
                    onClick={() => void runQueueAction("PROCESS_BATCH")}
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>{sc.actions.processBatch}</span>
                  </Button>
                </div>
              </Card>
            </>
          ) : null}
        </div>
      )}

      {/* ==================== QUEUE & HISTORY ==================== */}
      {tab === "queue" && (
        <div className="space-y-4">
          <Card className="p-3.5 sm:p-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <Input
                value={queueSearch}
                onChange={(e) => setQueueSearch(e.target.value)}
                placeholder={sc.labels.searchPlaceholder}
                className="pl-9"
              />
            </div>
            <div className="grid grid-cols-2 gap-2 sm:flex">
              <Select value={queueStatus} onChange={(e) => setQueueStatus(e.target.value)}>
                <option value="">{sc.labels.allStatuses}</option>
                {SMS_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </Select>
              <Select value={queueCategory} onChange={(e) => setQueueCategory(e.target.value)}>
                <option value="">{sc.labels.allCategories}</option>
                {SMS_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </Select>
            </div>
          </Card>

          {queueItems.length === 0 ? (
            <Card className="p-6">
              <EmptyState icon={<Clock className="h-6 w-6" />} title={sc.tabs.queue} description={sc.labels.noRecords} />
            </Card>
          ) : (
            <div className="space-y-2.5">
              {queueItems.map((m) => (
                <Card key={m.id} className="p-4 space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant={statusBadgeVariant(m.status)}>{m.status}</Badge>
                        <Badge variant="neutral">{m.category}</Badge>
                        <span className="text-[11px] font-semibold text-[#64748B]">
                          {m.maskedPhone}
                        </span>
                      </div>
                      <p className="text-sm font-extrabold text-[#0B1B5B]">
                        {m.recipientName} {m.studentCode ? `(${m.studentCode})` : ""}
                      </p>
                      <p className="text-xs text-[#475569] line-clamp-2">{m.messageBody}</p>
                      <p className="text-[11px] text-[#64748B]">
                        {m.segmentCount} {sc.labels.segments} • ₹{m.estimatedCostInr.toFixed(2)} •{" "}
                        {formatDate(m.createdAt, locale)}
                        {m.skipReason ? ` • ${m.skipReason}` : ""}
                        {m.failureReason ? ` • ${m.failureReason}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E2E8F0]">
                    <Button size="sm" variant="outline" onClick={() => setDetailItem(m)}>
                      {sc.actions.details}
                    </Button>
                    {m.status === "FAILED" && m.attemptCount < m.maxAttempts && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => void runQueueAction("RETRY", m.id)}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>{sc.actions.retry}</span>
                      </Button>
                    )}
                    {(m.status === "QUEUED" || m.status === "FAILED") && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => void runQueueAction("CANCEL", m.id)}
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>{sc.actions.cancel}</span>
                      </Button>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ==================== TEMPLATES ==================== */}
      {tab === "templates" && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button
              variant="gold"
              size="sm"
              disabled={!overview?.schemaReady}
              onClick={() => {
                setEditingTpl(null);
                setTplCode("");
                setTplName("");
                setTplCategory("FEE_REMINDER");
                setTplLocale("en");
                setTplBody("Dear {{student_name}}, your fee of {{amount}} is pending. Please contact Shree Vidhya Coaching Classes for details.");
                setTplActive(true);
                setTplModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              <span>{sc.actions.newTemplate}</span>
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {templates.map((tpl) => (
              <Card key={tpl.id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-extrabold text-[#0B1B5B]">{tpl.name}</p>
                    <p className="text-[11px] font-mono text-[#64748B]">{tpl.code}</p>
                  </div>
                  <Badge variant={tpl.isActive ? "success" : "neutral"}>
                    {tpl.isActive ? sc.labels.active : sc.labels.inactive}
                  </Badge>
                </div>
                <p className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-2.5 text-xs text-[#334155]">
                  {tpl.body}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B]">
                  <span>
                    {tpl.category} • {tpl.locale.toUpperCase()} • {tpl.charCount} {sc.labels.chars} • {tpl.segmentCount} {sc.labels.segments} ({tpl.encoding})
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditingTpl(tpl);
                      setTplCode(tpl.code);
                      setTplName(tpl.name);
                      setTplCategory(tpl.category);
                      setTplLocale(tpl.locale);
                      setTplBody(tpl.body);
                      setTplActive(tpl.isActive);
                      setTplModalOpen(true);
                    }}
                  >
                    {sc.actions.editTemplate}
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* ==================== FEE REMINDERS ==================== */}
      {tab === "reminders" && (
        <div className="space-y-4">
          <Card className="p-4 sm:p-6 space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#334155]">
                  {sc.labels.periodKey}
                </label>
                <Input
                  value={periodKey}
                  onChange={(e) => setPeriodKey(e.target.value)}
                  placeholder="2027-01"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#334155]">
                  {sc.labels.locale}
                </label>
                <Select
                  value={reminderLocale}
                  onChange={(e) => setReminderLocale(e.target.value as SmsLocale)}
                >
                  {SMS_LOCALES.map((loc) => (
                    <option key={loc} value={loc}>{loc.toUpperCase()}</option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                loading={busy}
                disabled={!overview?.schemaReady}
                onClick={() => void runFeeReminder("preview")}
              >
                <Users className="h-4 w-4" />
                <span>{sc.actions.previewRecipients}</span>
              </Button>
              <Button
                variant="gold"
                loading={busy}
                disabled={!overview?.schemaReady}
                onClick={() => void runFeeReminder("prepare")}
              >
                <Play className="h-4 w-4" />
                <span>{sc.actions.prepareReminders}</span>
              </Button>
            </div>
          </Card>

          {reminderPreview && (
            <Card className="p-4 space-y-4">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                  <p className="text-[11px] text-[#64748B]">{sc.labels.eligibleCount}</p>
                  <p className="text-lg font-extrabold text-[#0B1B5B] tabular-nums">
                    {reminderPreview.eligibleCount}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                  <p className="text-[11px] text-[#64748B]">{sc.labels.skippedCount}</p>
                  <p className="text-lg font-extrabold text-[#B45309] tabular-nums">
                    {reminderPreview.skippedCount}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                  <p className="text-[11px] text-[#64748B]">{sc.labels.duplicateCount}</p>
                  <p className="text-lg font-extrabold text-[#475569] tabular-nums">
                    {reminderPreview.duplicateCount}
                  </p>
                </div>
                <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-3">
                  <p className="text-[11px] text-[#92400E]">{sc.labels.estCostLabel}</p>
                  <p className="text-lg font-extrabold text-[#B45309] tabular-nums">
                    ₹{reminderPreview.estimatedTotalCostInr.toFixed(2)}
                  </p>
                </div>
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-[#E2E8F0] rounded-xl border border-[#E2E8F0]">
                {reminderPreview.candidates.map((c) => (
                  <div key={c.studentUserId} className="p-3 text-xs space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-[#0B1B5B]">
                        {c.studentName} ({c.studentCode}) • {c.maskedPhone}
                      </span>
                      <Badge variant={c.eligible ? "success" : "warning"}>
                        {c.eligible ? `₹${c.pendingAmount}` : c.skipReason}
                      </Badge>
                    </div>
                    <p className="text-[#475569]">{c.previewMessage}</p>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      {/* ==================== SETTINGS ==================== */}
      {tab === "settings" && (
        <Card className="p-4 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-xs font-bold text-[#0F172A]">
              <span>{sc.labels.smsEnabled}</span>
              <input
                type="checkbox"
                checked={settingsForm.smsEnabled}
                onChange={(e) => setSettingsForm((p) => ({ ...p, smsEnabled: e.target.checked }))}
                className="h-4 w-4 accent-[#0B1B5B]"
              />
            </label>
            <div className="flex items-center justify-between rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-xs font-bold text-[#92400E]">
              <span>{sc.labels.simulationMode}</span>
              <Badge variant="warning">ON</Badge>
            </div>
            <label className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-xs font-bold text-[#0F172A]">
              <span>{sc.labels.monthlyReminderEnabled}</span>
              <input
                type="checkbox"
                checked={settingsForm.monthlyReminderEnabled}
                onChange={(e) =>
                  setSettingsForm((p) => ({ ...p, monthlyReminderEnabled: e.target.checked }))
                }
                className="h-4 w-4 accent-[#0B1B5B]"
              />
            </label>
            <label className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-xs font-bold text-[#0F172A]">
              <span>{sc.actions.pauseQueue}</span>
              <input
                type="checkbox"
                checked={settingsForm.processingPaused}
                onChange={(e) =>
                  setSettingsForm((p) => ({ ...p, processingPaused: e.target.checked }))
                }
                className="h-4 w-4 accent-[#0B1B5B]"
              />
            </label>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#334155]">
                {sc.labels.estimatedRateInr}
              </label>
              <Input
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={settingsForm.estimatedRateInr}
                onChange={(e) =>
                  setSettingsForm((p) => ({
                    ...p,
                    estimatedRateInr: Number(e.target.value) || 0,
                  }))
                }
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#334155]">
                {sc.labels.maxRetries}
              </label>
              <Input
                type="number"
                min="0"
                max="10"
                value={settingsForm.maxRetries}
                onChange={(e) =>
                  setSettingsForm((p) => ({
                    ...p,
                    maxRetries: Number.parseInt(e.target.value, 10) || 0,
                  }))
                }
              />
            </div>
          </div>

          <p className="text-[11px] text-[#64748B]">{sc.labels.rateNote}</p>

          <div className="flex justify-end">
            <Button
              variant="gold"
              loading={busy}
              disabled={!overview?.schemaReady}
              onClick={() => void saveSettings()}
            >
              {sc.actions.saveSettings}
            </Button>
          </div>
        </Card>
      )}

      {/* ==================== MESSAGE ATTEMPTS MODAL ==================== */}
      <Modal
        open={Boolean(detailItem)}
        onClose={() => setDetailItem(null)}
        title={detailItem ? `${detailItem.recipientName} • ${detailItem.maskedPhone}` : ""}
        size="md"
      >
        {detailItem && (
          <div className="space-y-3 text-xs">
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-[#0F172A]">
              {detailItem.messageBody}
            </div>
            {(attemptsMap[detailItem.id] ?? []).length === 0 ? (
              <p className="text-[#64748B]">{sc.labels.noAttempts}</p>
            ) : (
              <div className="divide-y divide-[#E2E8F0] rounded-xl border border-[#E2E8F0]">
                {(attemptsMap[detailItem.id] ?? []).map((a) => (
                  <div key={a.attemptNumber} className="flex items-center justify-between gap-2 p-3">
                    <div>
                      <p className="font-bold text-[#0B1B5B]">
                        Attempt #{a.attemptNumber} • {a.providerKey}
                      </p>
                      <p className="text-[11px] text-[#64748B]">
                        {a.providerRef || a.errorMessage || a.errorCode || "—"}
                      </p>
                    </div>
                    <Badge variant={statusBadgeVariant(a.status)}>{a.status}</Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* ==================== TEMPLATE MODAL ==================== */}
      <Modal
        open={tplModalOpen}
        onClose={() => setTplModalOpen(false)}
        title={editingTpl ? sc.actions.editTemplate : sc.actions.newTemplate}
        size="md"
      >
        <div className="space-y-3">
          {!editingTpl && (
            <div>
              <label className="mb-1 block text-xs font-bold text-[#334155]">
                {sc.labels.templateCode}
              </label>
              <Input
                value={tplCode}
                onChange={(e) => setTplCode(e.target.value.toUpperCase())}
                placeholder="FEE_REMINDER_CUSTOM"
              />
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-bold text-[#334155]">
              {sc.labels.templateName}
            </label>
            <Input value={tplName} onChange={(e) => setTplName(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#334155]">
                {sc.labels.category}
              </label>
              <Select value={tplCategory} onChange={(e) => setTplCategory(e.target.value as SmsCategory)}>
                {SMS_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#334155]">
                {sc.labels.locale}
              </label>
              <Select value={tplLocale} onChange={(e) => setTplLocale(e.target.value as SmsLocale)}>
                {SMS_LOCALES.map((loc) => (
                  <option key={loc} value={loc}>{loc.toUpperCase()}</option>
                ))}
              </Select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-[#334155]">
              {sc.labels.messageBody}
            </label>
            <textarea
              value={tplBody}
              onChange={(e) => setTplBody(e.target.value)}
              rows={3}
              className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs text-[#0F172A] focus:border-[#0B1B5B] focus:outline-none"
            />
            <p className="mt-1 text-[10.5px] text-[#64748B]">{sc.labels.placeholdersHint}</p>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs space-y-1">
            <p className="font-bold text-[#0B1B5B]">
              {tplPreview.seg.charCount} {sc.labels.chars} • {tplPreview.seg.segmentCount}{" "}
              {sc.labels.segments} ({tplPreview.seg.encoding}) • Est. ₹{tplPreview.cost.toFixed(2)}
            </p>
            <p className="text-[#475569]">{tplPreview.rendered || "—"}</p>
          </div>
          <label className="flex items-center gap-2 text-xs font-bold text-[#334155]">
            <input
              type="checkbox"
              checked={tplActive}
              onChange={(e) => setTplActive(e.target.checked)}
              className="h-4 w-4 accent-[#0B1B5B]"
            />
            <span>{sc.labels.active}</span>
          </label>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setTplModalOpen(false)}>
              {sc.actions.cancel}
            </Button>
            <Button variant="gold" loading={busy} onClick={() => void saveTemplate()}>
              {sc.actions.saveTemplate}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
