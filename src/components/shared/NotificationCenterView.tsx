"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Archive,
  Bell,
  BookOpen,
  CalendarDays,
  Check,
  CheckCheck,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileText,
  GraduationCap,
  Inbox,
  MailOpen,
  Megaphone,
  RotateCcw,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
  X,
} from "lucide-react";
import type { UserRole } from "@/lib/types";
import {
  COMPOSER_CATEGORIES,
  NOTIFICATION_PRIORITIES,
  TARGETABLE_ROLES,
  formatRelativeTime,
  getAllowedPrioritiesForRole,
  getPriorityBadgeVariant,
  type NotificationCategory,
  type NotificationPriority,
  type NotificationSettings,
  type TargetableRole,
  DEFAULT_NOTIFICATION_SETTINGS,
} from "@/lib/notifications";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { Badge, Button, Card, EmptyState, Input, PageHeader } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { cn, formatDate } from "@/lib/utils";

interface NotifItem {
  id: string;
  category: string;
  priority: string;
  title: string;
  body: string;
  link_path: string | null;
  is_read: boolean;
  read_at: string | null;
  related_student_user_id: string | null;
  related_student_name: string | null;
  delivery_status: string;
  archived_at: string | null;
  created_at: string;
}

interface ChildItem {
  id: string;
  fullName: string;
  studentCode: string;
}

interface RecipientCourse {
  id: string;
  code: string;
  name: string;
  categoryName: string;
}

interface RecipientBatch {
  id: string;
  name: string;
  courseId: string;
  courseName: string;
  academicYear: string;
}

interface RecipientStudent {
  id: string;
  fullName: string;
  studentCode: string;
  courseId: string | null;
  courseName: string | null;
  batchId: string | null;
  batchName: string | null;
}

interface PreviewData {
  studentCount: number;
  parentCount: number;
  roleUserCount?: number;
  totalUniqueUsers: number;
  excludedCount: number;
  invalidStudentCount?: number;
  targetMode: string;
  selectedCourses: { id: string; name: string }[];
  selectedBatches: { id: string; name: string }[];
  selectedRoles?: TargetableRole[];
}

interface CampaignItem {
  id: string;
  title: string;
  body: string;
  category: string;
  custom_category: string | null;
  priority: string;
  link_path: string | null;
  target_mode: string;
  target_summary: Record<string, unknown>;
  include_parents: boolean;
  total_recipients: number;
  delivered_count: number;
  failed_count: number;
  read_count: number;
  status: string;
  sent_at: string | null;
  sender_name: string | null;
  created_at: string;
}

interface CampaignRecipient {
  id: string;
  recipient_user_id: string;
  recipient_name: string;
  recipient_role: string;
  related_student_name: string | null;
  delivery_status: string;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
}

function getCategoryIcon(cat: string) {
  switch (cat) {
    case "EXAM":
    case "RESULT":
      return GraduationCap;
    case "ASSIGNMENT":
    case "HOMEWORK":
      return FileText;
    case "MATERIAL":
      return BookOpen;
    case "TIMETABLE":
    case "SCHEDULE":
      return Clock;
    case "ATTENDANCE":
    case "EVENT":
    case "HOLIDAY":
    case "LEAVE":
      return CalendarDays;
    case "FEE":
    case "FEE_REMINDER":
    case "PAYMENT":
      return Wallet;
    case "EMERGENCY":
    case "IMPORTANT":
      return AlertTriangle;
    case "GENERAL":
    case "ANNOUNCEMENT":
      return Megaphone;
    default:
      return Bell;
  }
}

export function NotificationCenterView({
  userRole,
  initialItems,
  initialUnreadCount,
  initialTotalPages = 1,
  initialChildren,
  initialSchemaReady,
}: {
  userRole: UserRole;
  initialItems: NotifItem[];
  initialUnreadCount: number;
  initialTotalPages?: number;
  initialChildren: ChildItem[];
  initialSchemaReady: boolean;
}) {
  const { t, locale } = useI18n();
  const { notify } = useToast();
  const nc = t.notifCenter;

  const isAdmin = userRole === "OWNER" || userRole === "ADMIN";
  const isTeacher = userRole === "TEACHER";
  const isParent = userRole === "PARENT";
  const canCompose = isAdmin || isTeacher;
  const allowedPriorities = useMemo(
    () => getAllowedPrioritiesForRole(userRole),
    [userRole]
  );

  const [tab, setTab] = useState<"inbox" | "compose" | "history" | "settings">("inbox");
  const [schemaReady, setSchemaReady] = useState(initialSchemaReady);

  // Inbox state
  const [items, setItems] = useState<NotifItem[]>(initialItems);
  const [unreadCount, setUnreadCount] = useState(initialUnreadCount);
  const [children, setChildren] = useState<ChildItem[]>(initialChildren);
  const [inboxLoading, setInboxLoading] = useState(false);
  const [inboxError, setInboxError] = useState(false);
  const [inboxSearch, setInboxSearch] = useState("");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [catFilter, setCatFilter] = useState("");
  const [prioFilter, setPrioFilter] = useState("");
  const [childFilter, setChildFilter] = useState("");
  const [includeArchived, setIncludeArchived] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(initialTotalPages);
  const [selectedNotif, setSelectedNotif] = useState<NotifItem | null>(null);

  // Composer state
  const [canBroadcastAll, setCanBroadcastAll] = useState(isAdmin);
  const [canTargetRoles, setCanTargetRoles] = useState(isAdmin);
  const [availableRoles, setAvailableRoles] = useState<TargetableRole[]>(
    isAdmin ? [...TARGETABLE_ROLES] : []
  );
  const [courses, setCourses] = useState<RecipientCourse[]>([]);
  const [batches, setBatches] = useState<RecipientBatch[]>([]);
  const [studentResults, setStudentResults] = useState<RecipientStudent[]>([]);
  const [studentSearch, setStudentSearch] = useState("");
  const [loadingRecipients, setLoadingRecipients] = useState(false);

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [category, setCategory] = useState<NotificationCategory>("GENERAL");
  const [customCategory, setCustomCategory] = useState("");
  const [priority, setPriority] = useState<NotificationPriority>("NORMAL");
  const [linkPath, setLinkPath] = useState("");
  const [allStudents, setAllStudents] = useState(false);
  const [selectedRoles, setSelectedRoles] = useState<TargetableRole[]>([]);
  const [selectedCourseIds, setSelectedCourseIds] = useState<string[]>([]);
  const [selectedBatchIds, setSelectedBatchIds] = useState<string[]>([]);
  const [selectedStudents, setSelectedStudents] = useState<RecipientStudent[]>([]);
  const [includeParents, setIncludeParents] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() =>
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? `svc-camp-${crypto.randomUUID()}`
      : ""
  );

  const [preview, setPreview] = useState<PreviewData | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // History state
  const [stats, setStats] = useState({
    totalSent: 0,
    totalRecipients: 0,
    unreadTotal: 0,
    failedTotal: 0,
    draftsCount: 0,
  });
  const [campaigns, setCampaigns] = useState<CampaignItem[]>([]);
  const [historyStatus, setHistoryStatus] = useState("");
  const [historySearch, setHistorySearch] = useState("");
  const [historyLoading, setHistoryLoading] = useState(false);
  const [detailCampaign, setDetailCampaign] = useState<CampaignItem | null>(null);
  const [detailRecipients, setDetailRecipients] = useState<CampaignRecipient[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);

  // Settings state (Admin/Owner)
  const [settings, setSettings] = useState<NotificationSettings>(DEFAULT_NOTIFICATION_SETTINGS);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [pushDiag, setPushDiag] = useState<{
    fcmConfigured: boolean;
    schemaReady: boolean;
    totalDevices: number;
    activeDevices: number;
    stats: {
      acceptedByFcm: number;
      deliveredAck: number;
      failed: number;
      skipped: number;
      invalidToken: number;
      pending: number;
      retryableCount: number;
    };
  } | null>(null);
  const [retryingPush, setRetryingPush] = useState(false);
  const [pushDiagLoading, setPushDiagLoading] = useState(false);
  const [pushDiagError, setPushDiagError] = useState(false);

  const notifyBell = () => {
    window.dispatchEvent(new Event("svc:notifications-updated"));
  };

  const catLabel = useCallback(
    (cat: string) =>
      (nc.categories as Record<string, string>)[cat] || cat,
    [nc.categories]
  );

  const prioLabel = useCallback(
    (prio: string) =>
      (nc.priorities as Record<string, string>)[prio] || prio,
    [nc.priorities]
  );

  const statusLabel = useCallback(
    (st: string) =>
      (nc.statuses as Record<string, string>)[st] || st,
    [nc.statuses]
  );

  // Load inbox
  const loadInbox = useCallback(async () => {
    setInboxLoading(true);
    setInboxError(false);
    try {
      const qs = new URLSearchParams();
      qs.set("page", String(page));
      qs.set("pageSize", "25");
      if (unreadOnly) qs.set("unreadOnly", "1");
      if (catFilter) qs.set("category", catFilter);
      if (prioFilter) qs.set("priority", prioFilter);
      if (childFilter) qs.set("childId", childFilter);
      if (inboxSearch.trim()) qs.set("q", inboxSearch.trim());
      if (includeArchived) qs.set("includeArchived", "1");

      const res = await fetch(`/api/notifications?${qs.toString()}`, { cache: "no-store" });
      if (!res.ok) {
        setInboxError(true);
        return;
      }
      const data = await res.json();
      setItems(data.items ?? []);
      setUnreadCount(data.unreadCount ?? 0);
      setTotalPages(data.totalPages ?? 1);
      if (Array.isArray(data.children)) setChildren(data.children);
      if (typeof data.schemaReady === "boolean") setSchemaReady(data.schemaReady);
    } catch {
      setInboxError(true);
    } finally {
      setInboxLoading(false);
    }
  }, [page, unreadOnly, catFilter, prioFilter, childFilter, inboxSearch, includeArchived]);

  useEffect(() => {
    if (tab !== "inbox") return;
    const timer = window.setTimeout(() => {
      void loadInbox();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [tab, loadInbox]);

  // Load recipient options when Compose opens or student search changes
  const loadRecipients = useCallback(async (searchText: string) => {
    if (!canCompose) return;
    setLoadingRecipients(true);
    try {
      const qs = new URLSearchParams();
      if (searchText.trim()) qs.set("q", searchText.trim());
      const res = await fetch(`/api/notifications/recipients?${qs.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
      setCanBroadcastAll(Boolean(data.canBroadcastAll));
      setCanTargetRoles(Boolean(data.canTargetRoles));
      if (Array.isArray(data.availableRoles)) setAvailableRoles(data.availableRoles);
      setCourses(data.courses ?? []);
      setBatches(data.batches ?? []);
      setStudentResults(data.students ?? []);
    } finally {
      setLoadingRecipients(false);
    }
  }, [canCompose]);

  useEffect(() => {
    if (tab !== "compose" || !canCompose) return;
    const timer = window.setTimeout(() => {
      void loadRecipients(studentSearch);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [tab, canCompose, studentSearch, loadRecipients]);

  // Load campaigns history
  const loadHistory = useCallback(async () => {
    if (!canCompose) return;
    setHistoryLoading(true);
    try {
      const qs = new URLSearchParams();
      if (historyStatus) qs.set("status", historyStatus);
      if (historySearch.trim()) qs.set("q", historySearch.trim());
      const res = await fetch(`/api/notifications/campaigns?${qs.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
      if (typeof data.migrationPending === "boolean") setSchemaReady(!data.migrationPending);
      if (data.stats) setStats(data.stats);
      setCampaigns(data.items ?? []);
    } finally {
      setHistoryLoading(false);
    }
  }, [canCompose, historyStatus, historySearch]);

  useEffect(() => {
    if (tab === "history" || (canCompose && tab === "compose")) {
      void loadHistory();
    }
  }, [tab, canCompose, loadHistory]);

  // Load auto-event settings & Android push diagnostics (Admin/Owner)
  const loadPushDiag = useCallback(async () => {
    if (!isAdmin) return;
    setPushDiagLoading(true);
    setPushDiagError(false);
    try {
      const res = await fetch("/api/admin/push/retry", { cache: "no-store" });
      if (!res.ok) {
        setPushDiagError(true);
        return;
      }
      const data = await res.json();
      setPushDiag({
        fcmConfigured: Boolean(data.fcmConfigured),
        schemaReady: Boolean(data.schemaReady),
        totalDevices: Number(data.totalDevices ?? data.activeDevices ?? 0),
        activeDevices: Number(data.activeDevices ?? 0),
        stats: {
          acceptedByFcm: Number(data.stats?.acceptedByFcm ?? data.stats?.sent ?? 0),
          deliveredAck: Number(data.stats?.deliveredAck ?? 0),
          failed: Number(data.stats?.failed ?? 0),
          skipped: Number(data.stats?.skipped ?? 0),
          invalidToken: Number(data.stats?.invalidToken ?? 0),
          pending: Number(data.stats?.pending ?? 0),
          retryableCount: Number(data.stats?.retryableCount ?? 0),
        },
      });
    } catch {
      setPushDiagError(true);
    } finally {
      setPushDiagLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (!isAdmin || tab !== "settings") return;
    void (async () => {
      const res = await fetch("/api/admin/notifications/settings", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data.settings) setSettings(data.settings);
        if (typeof data.migrationPending === "boolean") setSchemaReady(!data.migrationPending);
      }
    })();
    void loadPushDiag();
  }, [isAdmin, tab, loadPushDiag]);

  async function retryFailedPushes() {
    if (retryingPush) return;
    setRetryingPush(true);
    try {
      const res = await fetch("/api/admin/push/retry", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(
          data.error === "fcmNotConfigured"
            ? nc.pushDiag.fcmNotConfiguredToast
            : t.p2.actionFailed,
          "error"
        );
        return;
      }
      notify(
        `Retried ${data.retried ?? 0}: ${data.sent ?? 0} accepted by FCM, ${data.failed ?? 0} failed.`,
        "success"
      );
      void loadPushDiag();
    } finally {
      setRetryingPush(false);
    }
  }

  // Invalidate preview whenever targeting changes
  useEffect(() => {
    setPreview(null);
  }, [allStudents, selectedRoles, selectedCourseIds, selectedBatchIds, selectedStudents, includeParents]);

  // Regenerate idempotency key when compose content or targeting changes
  useEffect(() => {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      setIdempotencyKey(`svc-camp-${crypto.randomUUID()}`);
    }
  }, [title, body, category, priority, allStudents, selectedRoles, selectedCourseIds, selectedBatchIds, selectedStudents, includeParents]);

  const filteredBatches = useMemo(() => {
    if (selectedCourseIds.length === 0) return batches;
    return batches.filter((b) => selectedCourseIds.includes(b.courseId));
  }, [batches, selectedCourseIds]);

  async function markNotification(id: string, isRead: boolean) {
    try {
      const res = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, isRead }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(t.p2.actionFailed, "error");
        return;
      }
      setItems((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: isRead } : n))
      );
      if (typeof data.unreadCount === "number") {
        setUnreadCount(data.unreadCount);
      }
      if (selectedNotif?.id === id) {
        setSelectedNotif({ ...selectedNotif, is_read: isRead });
      }
      notifyBell();
    } catch {
      notify(t.p2.actionFailed, "error");
    }
  }

  async function archiveNotification(id: string) {
    try {
      const res = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, archive: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(t.p2.actionFailed, "error");
        return;
      }
      setItems((prev) => prev.filter((n) => n.id !== id));
      if (typeof data.unreadCount === "number") {
        setUnreadCount(data.unreadCount);
      }
      setSelectedNotif(null);
      notifyBell();
    } catch {
      notify(t.p2.actionFailed, "error");
    }
  }

  async function markAllRead() {
    try {
      const res = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAll: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(t.p2.actionFailed, "error");
        return;
      }
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(typeof data.unreadCount === "number" ? data.unreadCount : 0);
      notifyBell();
    } catch {
      notify(t.p2.actionFailed, "error");
    }
  }

  function openNotifDetail(item: NotifItem) {
    setSelectedNotif(item);
    if (!item.is_read) {
      void markNotification(item.id, true);
    }
  }

  function buildSelectionPayload() {
    return {
      allStudents: canBroadcastAll && allStudents,
      roles: canTargetRoles ? selectedRoles : [],
      courseIds: selectedCourseIds,
      batchIds: selectedBatchIds,
      studentUserIds: selectedStudents.map((s) => s.id),
      includeParents,
    };
  }

  async function runPreview() {
    const payload = buildSelectionPayload();
    if (
      !payload.allStudents &&
      payload.roles.length === 0 &&
      payload.courseIds.length === 0 &&
      payload.batchIds.length === 0 &&
      payload.studentUserIds.length === 0
    ) {
      notify(nc.composer.noRecipientsError, "error");
      return false;
    }
    setPreviewLoading(true);
    try {
      const res = await fetch("/api/notifications/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(data.error || t.p2.actionFailed, "error");
        return false;
      }
      setPreview(data as PreviewData);
      return true;
    } finally {
      setPreviewLoading(false);
    }
  }

  async function handlePrepareSend() {
    if (title.trim().length < 2 || body.trim().length < 3) {
      notify(nc.composer.noRecipientsError, "error");
      return;
    }
    const ok = await runPreview();
    if (ok) setConfirmModalOpen(true);
  }

  async function submitCampaign(action: "DRAFT" | "SEND") {
    if (submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/notifications/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          body: body.trim(),
          category,
          customCategory: category === "OTHER" ? customCategory.trim() : "",
          priority,
          linkPath: linkPath.trim(),
          idempotencyKey,
          action,
          recipients: buildSelectionPayload(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(
          data.error === "migrationPending"
            ? nc.composer.migrationPendingTitle
            : data.error === "urgentPriorityForbidden"
            ? nc.composer.urgentPriorityForbidden
            : data.error || t.p2.actionFailed,
          "error"
        );
        return;
      }

      notify(action === "SEND" ? nc.composer.sentSuccess : nc.composer.draftSuccess, "success");
      setConfirmModalOpen(false);
      setTitle("");
      setBody("");
      setCustomCategory("");
      setLinkPath("");
      setAllStudents(false);
      setSelectedRoles([]);
      setSelectedCourseIds([]);
      setSelectedBatchIds([]);
      setSelectedStudents([]);
      setIncludeParents(false);
      setPreview(null);
      notifyBell();
      setTab("history");
      void loadHistory();
    } finally {
      setSubmitting(false);
    }
  }

  async function openCampaignDetail(c: CampaignItem) {
    setDetailCampaign(c);
    setDetailLoading(true);
    try {
      const res = await fetch(`/api/notifications/campaigns/${c.id}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setDetailRecipients(data.recipients ?? []);
    } finally {
      setDetailLoading(false);
    }
  }

  async function runCampaignAction(
    id: string,
    action: "SEND_DRAFT" | "CANCEL" | "ARCHIVE" | "DUPLICATE" | "RESEND_FAILED"
  ) {
    const res = await fetch(`/api/notifications/campaigns/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      notify(t.p2.updatedSuccess, "success");
      void loadHistory();
      if (detailCampaign?.id === id) {
        if (action === "ARCHIVE" || action === "CANCEL") {
          setDetailCampaign(null);
        } else {
          void openCampaignDetail(detailCampaign);
        }
      }
      notifyBell();
    } else {
      notify(data.error || t.p2.actionFailed, "error");
    }
  }

  async function saveSettings() {
    setSettingsSaving(true);
    try {
      const res = await fetch("/api/admin/notifications/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (res.ok) {
        notify(nc.settings.savedSuccess, "success");
      } else {
        notify(t.p2.actionFailed, "error");
      }
    } finally {
      setSettingsSaving(false);
    }
  }

  const toggleInArray = (arr: string[], id: string) =>
    arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id];

  const pageSubtitle = isAdmin
    ? nc.adminSubtitle
    : isTeacher
    ? nc.teacherSubtitle
    : nc.subtitle;

  return (
    <div className="space-y-5">
      <PageHeader
        title={nc.title}
        subtitle={pageSubtitle}
        badge={
          unreadCount > 0 ? (
            <Badge variant="gold">
              {unreadCount} {nc.stats.unreadCount}
            </Badge>
          ) : undefined
        }
        action={
          tab === "inbox" && items.some((n) => !n.is_read) ? (
            <Button variant="outline" size="sm" onClick={() => void markAllRead()}>
              <CheckCheck className="h-4 w-4" aria-hidden="true" />
              <span>{nc.actions.markAllRead}</span>
            </Button>
          ) : undefined
        }
      />

      {!schemaReady && canCompose && (
        <div className="rounded-2xl border border-[#F4B400]/60 bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E] flex items-start gap-2.5">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-[#D97706]" aria-hidden="true" />
          <div>
            <p className="font-bold">{nc.composer.migrationPendingTitle}</p>
            <p className="mt-0.5">{nc.composer.migrationPendingBody}</p>
          </div>
        </div>
      )}

      {/* Role-aware Tabs — Zero-Scroll Segmented Control */}
      {canCompose && (
        <div
          className={cn(
            "grid gap-1.5 rounded-2xl border border-[#E2E8F0] bg-[#F1F5F9]/90 p-1.5 sm:inline-flex sm:w-auto sm:flex-wrap sm:items-center",
            isAdmin ? "grid-cols-2" : "grid-cols-3"
          )}
        >
          {(
            [
              { key: "inbox", label: nc.tabs.inbox, icon: Inbox, count: unreadCount },
              { key: "compose", label: nc.tabs.compose, icon: Send },
              { key: "history", label: nc.tabs.history, icon: Clock, count: stats.draftsCount },
              ...(isAdmin
                ? [{ key: "settings" as const, label: nc.tabs.settings, icon: Settings }]
                : []),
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
                  "inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-all cursor-pointer svc-focus sm:min-h-[38px] sm:w-auto sm:px-4 sm:gap-2",
                  active
                    ? "bg-[#0B1B5B] text-white shadow-[0_6px_16px_-8px_rgba(11,27,91,0.55)]"
                    : "text-[#475569] hover:bg-white/80 hover:text-[#0B1B5B]"
                )}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
                {"count" in item && typeof item.count === "number" && item.count > 0 && (
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-extrabold leading-none tabular-nums",
                      active ? "bg-[#F4B400] text-[#0B1B5B]" : "bg-[#E0E7FF] text-[#0B1B5B]"
                    )}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Admin / Teacher KPI Stats */}
      {canCompose && (tab === "history" || tab === "compose") && schemaReady && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Card accent="indigo" className="p-3.5 sm:p-4">
            <p className="text-[11px] font-semibold text-[#64748B]">{nc.stats.totalSent}</p>
            <p className="mt-1 text-xl font-extrabold text-[#0B1B5B] tabular-nums">
              {stats.totalSent}
            </p>
          </Card>
          <Card className="p-3.5 sm:p-4">
            <p className="text-[11px] font-semibold text-[#64748B]">{nc.stats.totalRecipients}</p>
            <p className="mt-1 text-xl font-extrabold text-[#0B1B5B] tabular-nums">
              {stats.totalRecipients}
            </p>
          </Card>
          <Card accent="gold" className="p-3.5 sm:p-4 bg-[#FFFBEB]/60 border-[#FDE68A]">
            <p className="text-[11px] font-semibold text-[#92400E]">{nc.stats.unreadCount}</p>
            <p className="mt-1 text-xl font-extrabold text-[#B45309] tabular-nums">
              {stats.unreadTotal}
            </p>
          </Card>
          <Card className="p-3.5 sm:p-4">
            <p className="text-[11px] font-semibold text-[#64748B]">{nc.stats.failedCount}</p>
            <p
              className={cn(
                "mt-1 text-xl font-extrabold tabular-nums",
                stats.failedTotal > 0 ? "text-[#DC2626]" : "text-[#047857]"
              )}
            >
              {stats.failedTotal}
            </p>
          </Card>
        </div>
      )}

      {/* ==================== INBOX TAB ==================== */}
      {tab === "inbox" && (
        <div className="space-y-4">
          {/* Parent Multi-Child Filter Strip */}
          {isParent && children.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setChildFilter("");
                  setPage(1);
                }}
                className={cn(
                  "min-h-[34px] shrink-0 rounded-full border px-3.5 text-xs font-bold cursor-pointer",
                  childFilter === ""
                    ? "border-[#0B1B5B] bg-[#0B1B5B] text-white"
                    : "border-[#E2E8F0] bg-white text-[#475569]"
                )}
              >
                {nc.filters.allChildren}
              </button>
              {children.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => {
                    setChildFilter(ch.id);
                    setPage(1);
                  }}
                  className={cn(
                    "min-h-[34px] shrink-0 rounded-full border px-3.5 text-xs font-bold cursor-pointer",
                    childFilter === ch.id
                      ? "border-[#0B1B5B] bg-[#0B1B5B] text-white"
                      : "border-[#E2E8F0] bg-white text-[#475569]"
                  )}
                >
                  {ch.fullName}
                </button>
              ))}
            </div>
          )}

          {/* Filter Toolbar */}
          <Card className="p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="relative flex-1 min-w-0">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                <Input
                  value={inboxSearch}
                  onChange={(e) => {
                    setInboxSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder={nc.filters.searchPlaceholder}
                  className="pl-9"
                />
              </div>
              <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center sm:shrink-0">
                <div className="sm:w-[155px]">
                  <Select
                    value={catFilter}
                    onChange={(e) => {
                      setCatFilter(e.target.value);
                      setPage(1);
                    }}
                    className="text-xs"
                  >
                    <option value="">{nc.filters.allCategories}</option>
                    {COMPOSER_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {catLabel(c)}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="sm:w-[140px]">
                  <Select
                    value={prioFilter}
                    onChange={(e) => {
                      setPrioFilter(e.target.value);
                      setPage(1);
                    }}
                    className="text-xs"
                  >
                    <option value="">{nc.filters.allPriorities}</option>
                    {NOTIFICATION_PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {prioLabel(p)}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setUnreadOnly(!unreadOnly);
                  setPage(1);
                }}
                className={cn(
                  "min-h-[32px] rounded-full border px-3 text-[11px] font-bold cursor-pointer",
                  unreadOnly
                    ? "border-[#F4B400] bg-[#FFFBEB] text-[#92400E]"
                    : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]"
                )}
              >
                {nc.filters.unreadOnly}
              </button>
              {schemaReady && (
                <button
                  type="button"
                  onClick={() => {
                    setIncludeArchived(!includeArchived);
                    setPage(1);
                  }}
                  className={cn(
                    "min-h-[32px] rounded-full border px-3 text-[11px] font-bold cursor-pointer",
                    includeArchived
                      ? "border-[#0B1B5B] bg-[#EEF2FF] text-[#0B1B5B]"
                      : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]"
                  )}
                >
                  {nc.filters.includeArchived}
                </button>
              )}
            </div>
          </Card>

          {/* Notification Cards */}
          {inboxError ? (
            <Card className="border-[#FECACA] bg-[#FEF2F2]/60 p-6 text-center space-y-3">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#FEE2E2] text-[#DC2626]">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="text-sm font-bold text-[#991B1B]">{t.p2.actionFailed}</p>
              <Button variant="outline" size="sm" onClick={() => void loadInbox()}>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retry</span>
              </Button>
            </Card>
          ) : inboxLoading && items.length === 0 ? (
            <div className="space-y-3">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-24 rounded-2xl border border-[#E2E8F0] bg-white animate-pulse" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <Card className="p-6">
              <EmptyState
                icon={<Bell className="h-6 w-6" />}
                title={nc.empty.inboxTitle}
                description={nc.empty.inboxBody}
              />
            </Card>
          ) : (
            <div className="space-y-2.5">
              {items.map((n) => {
                const Icon = getCategoryIcon(n.category);
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => openNotifDetail(n)}
                    className={cn(
                      "w-full text-left rounded-2xl border bg-white p-4 transition-all hover:shadow-md cursor-pointer svc-focus",
                      n.is_read
                        ? "border-[#E2E8F0] opacity-85 hover:opacity-100"
                        : "border-[#F4B400]/55 border-l-4 border-l-[#F4B400] shadow-xs"
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={cn(
                          "mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                          n.priority === "URGENT"
                            ? "bg-[#FEF2F2] text-[#DC2626]"
                            : n.is_read
                            ? "bg-[#F1F5F9] text-[#64748B]"
                            : "bg-[#EEF2FF] text-[#0B1B5B]"
                        )}
                      >
                        <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {!n.is_read && (
                              <span
                                className="h-2 w-2 rounded-full bg-[#F4B400]"
                                aria-hidden="true"
                              />
                            )}
                            <Badge variant={n.is_read ? "neutral" : "gold"}>
                              {catLabel(n.category)}
                            </Badge>
                            {n.priority && n.priority !== "NORMAL" && (
                              <Badge variant={getPriorityBadgeVariant(n.priority)}>
                                {prioLabel(n.priority)}
                              </Badge>
                            )}
                            {isParent && n.related_student_name && (
                              <Badge variant="indigo">
                                {nc.history.childPrefix}: {n.related_student_name}
                              </Badge>
                            )}
                          </div>
                          <span className="text-[11px] font-medium text-[#64748B] whitespace-nowrap">
                            {formatRelativeTime(n.created_at, locale)}
                          </span>
                        </div>
                        <p className="mt-1.5 text-sm font-extrabold text-[#0B1B5B] line-clamp-1">
                          {n.title}
                        </p>
                        <p className="mt-0.5 text-xs text-[#475569] line-clamp-2">{n.body}</p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                {t.common.back}
              </Button>
              <span className="text-xs font-semibold text-[#475569] tabular-nums">
                {page} / {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </Button>
            </div>
          )}
        </div>
      )}

      {/* ==================== COMPOSE TAB (ADMIN / OWNER / TEACHER) ==================== */}
      {tab === "compose" && canCompose && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
          <div className="xl:col-span-2 space-y-4">
            {/* Step 1: Message Details */}
            <Card accent="indigo" className="p-4 sm:p-6 space-y-4">
              <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-3">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0B1B5B] text-xs font-extrabold text-[#F4B400]">
                  1
                </span>
                <h2 className="text-sm font-extrabold text-[#0B1B5B]">
                  {nc.composer.stepMessage}
                </h2>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#334155]">
                  {nc.composer.titleLabel} *
                </label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={180}
                  placeholder={nc.composer.titlePlaceholder}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#334155]">
                  {nc.composer.bodyLabel} *
                </label>
                <textarea
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  rows={4}
                  maxLength={4000}
                  placeholder={nc.composer.bodyPlaceholder}
                  className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0B1B5B] focus:outline-none focus:ring-2 focus:ring-[#0B1B5B]/15"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#334155]">
                    {nc.composer.categoryLabel}
                  </label>
                  <Select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as NotificationCategory)}
                  >
                    {COMPOSER_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {catLabel(c)}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#334155]">
                    {nc.composer.linkPathLabel}
                  </label>
                  <Input
                    value={linkPath}
                    onChange={(e) => setLinkPath(e.target.value)}
                    placeholder="/student/exams"
                  />
                  <p className="mt-1 text-[10.5px] text-[#64748B]">{nc.composer.linkPathHint}</p>
                </div>
              </div>

              {category === "OTHER" && (
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#334155]">
                    {nc.composer.customCategoryLabel}
                  </label>
                  <Input
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value)}
                    maxLength={60}
                  />
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-bold text-[#334155]">
                  {nc.composer.priorityLabel}
                </label>
                <div
                  className={cn(
                    "grid grid-cols-2 gap-2",
                    allowedPriorities.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-4"
                  )}
                >
                  {allowedPriorities.map((p) => {
                    const active = priority === p;
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPriority(p)}
                        className={cn(
                          "min-h-[38px] rounded-xl border px-3 text-xs font-bold transition-all cursor-pointer svc-focus",
                          active
                            ? p === "URGENT"
                              ? "border-[#DC2626] bg-[#DC2626] text-white"
                              : p === "HIGH"
                              ? "border-[#D97706] bg-[#FEF3C7] text-[#92400E]"
                              : p === "IMPORTANT"
                              ? "border-[#0B1B5B] bg-[#0B1B5B] text-white"
                              : "border-[#0B1B5B] bg-[#EEF2FF] text-[#0B1B5B]"
                            : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#0B1B5B]/30"
                        )}
                      >
                        {prioLabel(p)}
                      </button>
                    );
                  })}
                </div>
                {isTeacher && (
                  <p className="mt-1.5 text-[11px] text-[#64748B]">
                    {nc.composer.teacherPriorityNote}
                  </p>
                )}
              </div>
            </Card>

            {/* Step 2: Advanced Recipient Targeting */}
            <Card accent="gold" className="p-4 sm:p-6 space-y-4">
              <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-3">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#F4B400] text-xs font-extrabold text-[#0B1B5B]">
                  2
                </span>
                <h2 className="text-sm font-extrabold text-[#0B1B5B]">
                  {nc.composer.stepRecipients}
                </h2>
              </div>

              {isTeacher && (
                <div className="rounded-xl border border-[#38BDF8]/40 bg-[#F0F9FF] px-3.5 py-2.5 text-xs text-[#0369A1] flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{nc.composer.teacherScopeNote}</span>
                </div>
              )}

              {canBroadcastAll && (
                <label className="flex items-start gap-3 rounded-xl border border-[#0B1B5B]/20 bg-[#EEF2FF]/60 p-3.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allStudents}
                    onChange={(e) => setAllStudents(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#0B1B5B]"
                  />
                  <div>
                    <p className="text-xs font-extrabold text-[#0B1B5B]">
                      {nc.composer.allStudentsToggle}
                    </p>
                    <p className="text-[11px] text-[#475569]">{nc.composer.allStudentsHint}</p>
                  </div>
                </label>
              )}

              {canTargetRoles && availableRoles.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-[#334155]">
                    Target by Role (Optional)
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {availableRoles.map((r) => {
                      const checked = selectedRoles.includes(r);
                      const label =
                        r === "STUDENT"
                          ? "Students"
                          : r === "TEACHER"
                          ? "Teachers"
                          : r === "ADMIN"
                          ? "Admins"
                          : "Owners";
                      return (
                        <button
                          key={r}
                          type="button"
                          onClick={() =>
                            setSelectedRoles((prev) =>
                              prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]
                            )
                          }
                          className={cn(
                            "inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-all cursor-pointer",
                            checked
                              ? "border-[#0B1B5B] bg-[#0B1B5B] text-white"
                              : "border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] hover:border-[#0B1B5B]/40"
                          )}
                        >
                          {checked && <Check className="h-3 w-3 text-[#F4B400]" />}
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {!allStudents && (
                <>
                  {/* Standards / Courses multi-select chips */}
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-[#334155]">
                      {nc.composer.selectStandards}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {courses.map((c) => {
                        const checked = selectedCourseIds.includes(c.id);
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() =>
                              setSelectedCourseIds((prev) => toggleInArray(prev, c.id))
                            }
                            className={cn(
                              "inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-all cursor-pointer",
                              checked
                                ? "border-[#0B1B5B] bg-[#0B1B5B] text-white"
                                : "border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] hover:border-[#0B1B5B]/40"
                            )}
                          >
                            {checked && <Check className="h-3 w-3 text-[#F4B400]" />}
                            <span>{c.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Batches multi-select chips */}
                  {filteredBatches.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-bold text-[#334155]">
                        {nc.composer.selectBatches}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {filteredBatches.map((b) => {
                          const checked = selectedBatchIds.includes(b.id);
                          return (
                            <button
                              key={b.id}
                              type="button"
                              onClick={() =>
                                setSelectedBatchIds((prev) => toggleInArray(prev, b.id))
                              }
                              className={cn(
                                "inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-all cursor-pointer",
                                checked
                                  ? "border-[#7C3AED] bg-[#7C3AED] text-white"
                                  : "border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] hover:border-[#7C3AED]/40"
                              )}
                            >
                              {checked && <Check className="h-3 w-3" />}
                              <span>
                                {b.name} ({b.courseName})
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Searchable Individual Students */}
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-[#334155]">
                      {nc.composer.searchStudents}
                    </p>
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                      <Input
                        value={studentSearch}
                        onChange={(e) => setStudentSearch(e.target.value)}
                        placeholder={nc.composer.searchStudentsPlaceholder}
                        className="pl-9"
                      />
                    </div>

                    {selectedStudents.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {selectedStudents.map((s) => (
                          <span
                            key={s.id}
                            className="inline-flex items-center gap-1.5 rounded-full border border-[#F4B400]/60 bg-[#FFFBEB] px-3 py-1 text-xs font-bold text-[#0B1B5B]"
                          >
                            <span>{s.fullName}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedStudents((prev) => prev.filter((x) => x.id !== s.id))
                              }
                              aria-label={`Remove ${s.fullName}`}
                              className="text-[#92400E] hover:text-[#DC2626] cursor-pointer"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="max-h-52 overflow-y-auto rounded-xl border border-[#E2E8F0] divide-y divide-[#E2E8F0]">
                      {loadingRecipients ? (
                        <p className="p-3 text-xs text-[#64748B]">{t.brand.loading}</p>
                      ) : studentResults.length === 0 ? (
                        <p className="p-3 text-xs text-[#64748B]">{t.p2.noRecords}</p>
                      ) : (
                        studentResults.map((s) => {
                          const isSelected = selectedStudents.some((x) => x.id === s.id);
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() =>
                                setSelectedStudents((prev) =>
                                  isSelected
                                    ? prev.filter((x) => x.id !== s.id)
                                    : [...prev, s]
                                )
                              }
                              className={cn(
                                "flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-xs transition-colors cursor-pointer",
                                isSelected ? "bg-[#EEF2FF]" : "hover:bg-[#F8FAFC]"
                              )}
                            >
                              <div className="min-w-0">
                                <p className="truncate font-bold text-[#0F172A]">{s.fullName}</p>
                                <p className="truncate text-[11px] text-[#64748B]">
                                  {s.studentCode}
                                  {s.courseName ? ` • ${s.courseName}` : ""}
                                  {s.batchName ? ` • ${s.batchName}` : ""}
                                </p>
                              </div>
                              <span
                                className={cn(
                                  "flex h-5 w-5 shrink-0 items-center justify-center rounded-md border",
                                  isSelected
                                    ? "border-[#0B1B5B] bg-[#0B1B5B] text-white"
                                    : "border-[#CBD5E1] bg-white"
                                )}
                              >
                                {isSelected && <Check className="h-3.5 w-3.5" />}
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                </>
              )}

              {/* Include Verified Parents Toggle */}
              <label className="flex items-start gap-3 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5]/60 p-3.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeParents}
                  onChange={(e) => setIncludeParents(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#047857]"
                />
                <div>
                  <p className="text-xs font-extrabold text-[#065F46]">
                    {nc.composer.includeParents}
                  </p>
                  <p className="text-[11px] text-[#047857]">{nc.composer.includeParentsHint}</p>
                </div>
              </label>
            </Card>
          </div>

          {/* Step 3: Live Preview & Actions Sidebar */}
          <div className="space-y-4">
            <Card className="p-4 sm:p-5 space-y-4 xl:sticky xl:top-20">
              <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-3">
                <Sparkles className="h-4 w-4 text-[#F4B400]" aria-hidden="true" />
                <h2 className="text-sm font-extrabold text-[#0B1B5B]">
                  {nc.composer.stepPreview}
                </h2>
              </div>

              {/* Message Card Preview */}
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="gold">{catLabel(category)}</Badge>
                  {priority !== "NORMAL" && (
                    <Badge variant={getPriorityBadgeVariant(priority)}>
                      {prioLabel(priority)}
                    </Badge>
                  )}
                </div>
                <p className="text-sm font-extrabold text-[#0B1B5B]">
                  {title.trim() || nc.composer.titlePlaceholder}
                </p>
                <p className="text-xs text-[#475569] whitespace-pre-wrap">
                  {body.trim() || nc.composer.bodyPlaceholder}
                </p>
              </div>

              <Button
                type="button"
                variant="outline"
                loading={previewLoading}
                onClick={() => void runPreview()}
                className="w-full justify-center"
              >
                <Users className="h-4 w-4" aria-hidden="true" />
                <span>{nc.actions.previewRecipients}</span>
              </Button>

              {preview && (
                <div className="rounded-xl border border-[#0B1B5B]/15 bg-[#EEF2FF]/60 p-3.5 space-y-2 text-xs">
                  <p className="font-bold text-[#0B1B5B]">{nc.composer.previewTitle}</p>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-lg bg-white p-2 text-center">
                      <p className="text-[10px] text-[#64748B]">{nc.composer.studentsCount}</p>
                      <p className="text-base font-extrabold text-[#0B1B5B] tabular-nums">
                        {preview.studentCount}
                      </p>
                    </div>
                    <div className="rounded-lg bg-white p-2 text-center">
                      <p className="text-[10px] text-[#64748B]">{nc.composer.parentsCount}</p>
                      <p className="text-base font-extrabold text-[#047857] tabular-nums">
                        {preview.parentCount}
                      </p>
                    </div>
                  </div>
                  <p className="flex justify-between text-[11px] font-semibold text-[#334155]">
                    <span>{nc.composer.uniqueTotal}</span>
                    <strong className="tabular-nums">{preview.totalUniqueUsers}</strong>
                  </p>
                  {typeof preview.roleUserCount === "number" && preview.roleUserCount > 0 && (
                    <p className="flex justify-between text-[11px] text-[#0B1B5B]">
                      <span>Role Recipients</span>
                      <strong className="tabular-nums">{preview.roleUserCount}</strong>
                    </p>
                  )}
                  {preview.excludedCount > 0 && (
                    <p className="flex justify-between text-[11px] text-[#B45309]">
                      <span>{nc.composer.excludedCount}</span>
                      <strong className="tabular-nums">{preview.excludedCount}</strong>
                    </p>
                  )}
                </div>
              )}

              <div className="space-y-2 pt-1">
                <Button
                  type="button"
                  variant="gold"
                  disabled={!schemaReady || submitting}
                  onClick={() => void handlePrepareSend()}
                  className="w-full min-h-[44px] justify-center font-bold"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  <span>{nc.actions.sendNow}</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={!schemaReady || submitting || !title.trim() || !body.trim()}
                  onClick={() => void submitCampaign("DRAFT")}
                  className="w-full justify-center"
                >
                  <span>{nc.actions.saveDraft}</span>
                </Button>
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* ==================== HISTORY & DRAFTS TAB ==================== */}
      {tab === "history" && canCompose && (
        <div className="space-y-4">
          <Card className="p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {["", "SENT", "DRAFT", "ARCHIVED", "CANCELLED"].map((st) => (
                <button
                  key={st || "ALL"}
                  type="button"
                  onClick={() => setHistoryStatus(st)}
                  className={cn(
                    "min-h-[34px] shrink-0 rounded-full border px-3.5 text-xs font-bold cursor-pointer",
                    historyStatus === st
                      ? "border-[#0B1B5B] bg-[#0B1B5B] text-white"
                      : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]"
                  )}
                >
                  {st ? statusLabel(st) : nc.filters.all}
                </button>
              ))}
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <Input
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder={nc.filters.searchPlaceholder}
                className="pl-9"
              />
            </div>
          </Card>

          {historyLoading ? (
            <div className="h-32 rounded-2xl border border-[#E2E8F0] bg-white animate-pulse" />
          ) : campaigns.length === 0 ? (
            <Card className="p-6">
              <EmptyState
                icon={<Send className="h-6 w-6" />}
                title={nc.history.emptyTitle}
                description={nc.history.emptyBody}
              />
            </Card>
          ) : (
            <div className="space-y-3">
              {campaigns.map((c) => {
                const readPct =
                  c.delivered_count > 0
                    ? Math.round((c.read_count / c.delivered_count) * 100)
                    : 0;
                return (
                  <Card key={c.id} className="p-4 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge
                            variant={
                              c.status === "SENT"
                                ? "success"
                                : c.status === "DRAFT"
                                ? "warning"
                                : "neutral"
                            }
                          >
                            {statusLabel(c.status)}
                          </Badge>
                          <Badge variant="indigo">{catLabel(c.category)}</Badge>
                          {c.priority !== "NORMAL" && (
                            <Badge variant={getPriorityBadgeVariant(c.priority)}>
                              {prioLabel(c.priority)}
                            </Badge>
                          )}
                        </div>
                        <h3 className="text-sm font-extrabold text-[#0B1B5B]">{c.title}</h3>
                        <p className="text-xs text-[#475569] line-clamp-2">{c.body}</p>
                        <p className="text-[11px] text-[#64748B]">
                          {nc.history.sentBy}: {c.sender_name || "Admin"} •{" "}
                          {formatDate(c.sent_at || c.created_at, locale)}
                        </p>
                      </div>

                      {c.status === "SENT" && (
                        <div className="flex items-center gap-2 text-center shrink-0">
                          <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-1.5">
                            <p className="text-[10px] text-[#64748B]">{nc.history.deliveredLabel}</p>
                            <p className="text-sm font-extrabold text-[#0B1B5B] tabular-nums">
                              {c.delivered_count}
                            </p>
                          </div>
                          <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] px-3 py-1.5">
                            <p className="text-[10px] text-[#065F46]">{nc.history.readLabel}</p>
                            <p className="text-sm font-extrabold text-[#047857] tabular-nums">
                              {readPct}%
                            </p>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#E2E8F0]/80">
                      {c.status === "SENT" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void openCampaignDetail(c)}
                        >
                          <Users className="h-3.5 w-3.5" />
                          <span>{nc.actions.viewDetails}</span>
                        </Button>
                      )}
                      {c.status === "DRAFT" && (
                        <Button
                          size="sm"
                          variant="gold"
                          onClick={() => void runCampaignAction(c.id, "SEND_DRAFT")}
                        >
                          <Send className="h-3.5 w-3.5" />
                          <span>{nc.actions.sendDraft}</span>
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void runCampaignAction(c.id, "DUPLICATE")}
                      >
                        <Copy className="h-3.5 w-3.5" />
                        <span>{nc.actions.duplicate}</span>
                      </Button>
                      {isAdmin && c.status === "SENT" && (
                        <a
                          href={`/api/notifications/campaigns/${c.id}/export`}
                          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs font-bold text-[#0B1B5B] hover:bg-[#EEF2FF]"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>{nc.actions.exportCsv}</span>
                        </a>
                      )}
                      {c.status !== "ARCHIVED" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void runCampaignAction(c.id, "ARCHIVE")}
                        >
                          <Archive className="h-3.5 w-3.5" />
                          <span>{nc.actions.archive}</span>
                        </Button>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== AUTO-EVENTS SETTINGS TAB (ADMIN/OWNER) ==================== */}
      {tab === "settings" && isAdmin && (
        <div className="space-y-4">
        <Card className="p-4 sm:p-6 space-y-5">
          <div>
            <h2 className="text-base font-extrabold text-[#0B1B5B]">{nc.settings.title}</h2>
            <p className="mt-0.5 text-xs text-[#64748B]">{nc.settings.subtitle}</p>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(
              [
                ["autoAnnouncement", nc.settings.autoAnnouncement],
                ["autoExam", nc.settings.autoExam],
                ["autoResult", nc.settings.autoResult],
                ["autoAssignment", nc.settings.autoAssignment],
                ["autoAttendanceAbsent", nc.settings.autoAttendanceAbsent],
                ["autoTimetable", nc.settings.autoTimetable],
                ["autoMaterial", nc.settings.autoMaterial],
                ["autoPayment", nc.settings.autoPayment],
                ["notifyParentsOnAbsent", nc.settings.notifyParentsOnAbsent],
                ["notifyParentsOnResult", nc.settings.notifyParentsOnResult],
                ["notifyParentsOnPayment", nc.settings.notifyParentsOnPayment],
              ] as [keyof NotificationSettings, string][]
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 cursor-pointer hover:border-[#0B1B5B]/30"
              >
                <span className="text-xs font-bold text-[#0F172A]">{label}</span>
                <input
                  type="checkbox"
                  checked={settings[key]}
                  onChange={(e) =>
                    setSettings((prev) => ({ ...prev, [key]: e.target.checked }))
                  }
                  className="h-4 w-4 shrink-0 accent-[#0B1B5B]"
                />
              </label>
            ))}
          </div>
          <div className="flex justify-end">
            <Button
              variant="gold"
              loading={settingsSaving}
              disabled={!schemaReady}
              onClick={() => void saveSettings()}
            >
              {nc.settings.saveButton}
            </Button>
          </div>
        </Card>

        <Card className="p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold text-[#0B1B5B]">
                {nc.pushDiag.title}
              </h2>
              <p className="mt-0.5 text-xs text-[#64748B]">
                {nc.pushDiag.subtitle}
              </p>
            </div>
            {pushDiag && !pushDiagError && (
              <Badge variant={pushDiag.fcmConfigured ? "success" : "warning"}>
                {pushDiag.fcmConfigured
                  ? nc.pushDiag.configured
                  : nc.pushDiag.credentialsRequired}
              </Badge>
            )}
          </div>

          {pushDiagLoading && !pushDiag ? (
            <div className="space-y-3" role="status" aria-live="polite">
              <p className="text-xs font-medium text-[#64748B]">{nc.pushDiag.loading}</p>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="h-16 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] animate-pulse"
                  />
                ))}
              </div>
            </div>
          ) : pushDiagError ? (
            <div
              role="alert"
              className="rounded-xl border border-[#FECACA] bg-[#FEF2F2]/70 p-4 text-xs space-y-3"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" aria-hidden="true" />
                <div>
                  <p className="font-bold text-[#991B1B]">{nc.pushDiag.errorTitle}</p>
                  <p className="mt-0.5 text-[#7F1D1D]">{nc.pushDiag.errorBody}</p>
                </div>
              </div>
              <div className="flex justify-end">
                <Button variant="outline" size="sm" onClick={() => void loadPushDiag()}>
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{nc.pushDiag.retry}</span>
                </Button>
              </div>
            </div>
          ) : pushDiag ? (
            <>
              {pushDiag.totalDevices === 0 &&
                pushDiag.stats.acceptedByFcm === 0 &&
                pushDiag.stats.failed === 0 &&
                pushDiag.stats.skipped === 0 && (
                  <div className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-3 text-xs text-[#475569]">
                    <p className="font-bold text-[#0B1B5B]">{nc.pushDiag.emptyTitle}</p>
                    <p className="mt-0.5">{nc.pushDiag.emptyBody}</p>
                  </div>
                )}

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <p className="text-[11px] font-semibold text-[#64748B]">
                    {nc.pushDiag.registeredDevices}
                  </p>
                  <p className="mt-0.5 text-lg font-extrabold text-[#0B1B5B] tabular-nums">
                    {pushDiag.totalDevices}
                  </p>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <p className="text-[11px] font-semibold text-[#64748B]">
                    {nc.pushDiag.activeTokens}
                  </p>
                  <p className="mt-0.5 text-lg font-extrabold text-[#047857] tabular-nums">
                    {pushDiag.activeDevices}
                  </p>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <p className="text-[11px] font-semibold text-[#64748B]">
                    {nc.pushDiag.acceptedByFcm}
                  </p>
                  <p className="mt-0.5 text-lg font-extrabold text-[#0B1B5B] tabular-nums">
                    {pushDiag.stats.acceptedByFcm}
                  </p>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <p className="text-[11px] font-semibold text-[#64748B]">
                    {nc.pushDiag.deliveredAck}
                  </p>
                  <p className="mt-0.5 text-lg font-extrabold text-[#64748B] tabular-nums">
                    {pushDiag.stats.deliveredAck}
                  </p>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <p className="text-[11px] font-semibold text-[#64748B]">
                    {nc.pushDiag.failed}
                  </p>
                  <p className="mt-0.5 text-lg font-extrabold text-[#DC2626] tabular-nums">
                    {pushDiag.stats.failed}
                  </p>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <p className="text-[11px] font-semibold text-[#64748B]">
                    {nc.pushDiag.invalidTokens}
                  </p>
                  <p className="mt-0.5 text-lg font-extrabold text-[#B45309] tabular-nums">
                    {pushDiag.stats.invalidToken}
                  </p>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <p className="text-[11px] font-semibold text-[#64748B]">
                    {nc.pushDiag.skipped}
                  </p>
                  <p className="mt-0.5 text-lg font-extrabold text-[#475569] tabular-nums">
                    {pushDiag.stats.skipped}
                  </p>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <p className="text-[11px] font-semibold text-[#64748B]">
                    {nc.pushDiag.retryableQueue}
                  </p>
                  <p className="mt-0.5 text-lg font-extrabold text-[#0B1B5B] tabular-nums">
                    {pushDiag.stats.retryableCount}
                  </p>
                </div>
              </div>

              {!pushDiag.fcmConfigured && (
                <p className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2.5 text-xs text-[#92400E]">
                  {nc.pushDiag.configHint}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  loading={pushDiagLoading}
                  onClick={() => void loadPushDiag()}
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{nc.pushDiag.refresh}</span>
                </Button>
                <Button
                  variant="gold"
                  size="sm"
                  loading={retryingPush}
                  disabled={!pushDiag.fcmConfigured || pushDiag.stats.retryableCount === 0}
                  onClick={() => void retryFailedPushes()}
                >
                  <span>{nc.pushDiag.retryFailed}</span>
                </Button>
              </div>
            </>
          ) : null}
        </Card>
        </div>
      )}

      {/* ==================== NOTIFICATION DETAIL MODAL ==================== */}
      <Modal
        open={Boolean(selectedNotif)}
        onClose={() => setSelectedNotif(null)}
        title={selectedNotif?.title || ""}
        size="md"
      >
        {selectedNotif && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="gold">{catLabel(selectedNotif.category)}</Badge>
              {selectedNotif.priority && selectedNotif.priority !== "NORMAL" && (
                <Badge variant={getPriorityBadgeVariant(selectedNotif.priority)}>
                  {prioLabel(selectedNotif.priority)}
                </Badge>
              )}
              {isParent && selectedNotif.related_student_name && (
                <Badge variant="indigo">
                  {nc.history.childPrefix}: {selectedNotif.related_student_name}
                </Badge>
              )}
              <span className="text-[11px] text-[#64748B]">
                {formatDate(selectedNotif.created_at, locale)}
              </span>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-sm text-[#0F172A] whitespace-pre-wrap leading-relaxed">
              {selectedNotif.body}
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              {selectedNotif.link_path && (
                <Link
                  href={selectedNotif.link_path}
                  onClick={() => setSelectedNotif(null)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#0B1B5B] px-4 text-xs font-bold text-white hover:bg-[#132A7A]"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>{nc.actions.openLink}</span>
                </Link>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => void markNotification(selectedNotif.id, !selectedNotif.is_read)}
              >
                <MailOpen className="h-3.5 w-3.5" />
                <span>
                  {selectedNotif.is_read ? nc.actions.markUnread : nc.actions.markRead}
                </span>
              </Button>
              {schemaReady && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void archiveNotification(selectedNotif.id)}
                >
                  <Archive className="h-3.5 w-3.5" />
                  <span>{nc.actions.archive}</span>
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* ==================== CONFIRM SEND MODAL ==================== */}
      <Modal
        open={confirmModalOpen}
        onClose={() => setConfirmModalOpen(false)}
        title={nc.composer.confirmTitle}
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-xs text-[#475569]">{nc.composer.confirmBody}</p>
          {preview && (
            <div className="rounded-xl border border-[#F4B400]/50 bg-[#FFFBEB] p-3.5 space-y-1.5 text-xs">
              <p className="font-extrabold text-[#0B1B5B]">{title}</p>
              <p className="text-[#475569]">
                {nc.composer.studentsCount}: <strong>{preview.studentCount}</strong> •{" "}
                {nc.composer.parentsCount}: <strong>{preview.parentCount}</strong>
              </p>
              <p className="text-[#92400E] font-bold">
                {nc.composer.uniqueTotal}: {preview.totalUniqueUsers}
              </p>
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => setConfirmModalOpen(false)}
              disabled={submitting}
            >
              {nc.actions.backToEdit}
            </Button>
            <Button
              variant="gold"
              loading={submitting}
              onClick={() => void submitCampaign("SEND")}
            >
              <Send className="h-4 w-4" />
              <span>{nc.actions.confirmSend}</span>
            </Button>
          </div>
        </div>
      </Modal>

      {/* ==================== CAMPAIGN DELIVERY DETAILS MODAL ==================== */}
      <Modal
        open={Boolean(detailCampaign)}
        onClose={() => setDetailCampaign(null)}
        title={detailCampaign?.title || nc.history.recipientsHeader}
        size="md"
      >
        {detailCampaign && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {detailCampaign.failed_count > 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void runCampaignAction(detailCampaign.id, "RESEND_FAILED")}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{nc.actions.resendFailed}</span>
                </Button>
              )}
              {isAdmin && (
                <a
                  href={`/api/notifications/campaigns/${detailCampaign.id}/export`}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs font-bold text-[#0B1B5B] hover:bg-[#EEF2FF]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{nc.actions.exportCsv}</span>
                </a>
              )}
            </div>
            <div className="max-h-80 overflow-y-auto rounded-xl border border-[#E2E8F0] divide-y divide-[#E2E8F0]">
              {detailLoading ? (
                <p className="p-4 text-xs text-[#64748B]">{t.brand.loading}</p>
              ) : detailRecipients.length === 0 ? (
                <p className="p-4 text-xs text-[#64748B]">{t.p2.noRecords}</p>
              ) : (
                detailRecipients.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold text-[#0F172A]">{r.recipient_name}</p>
                      <p className="text-[10.5px] text-[#64748B]">
                        {r.recipient_role}
                        {r.related_student_name ? ` • ${r.related_student_name}` : ""}
                      </p>
                    </div>
                    <Badge variant={r.is_read ? "success" : r.delivery_status === "FAILED" ? "danger" : "neutral"}>
                      {r.delivery_status === "FAILED"
                        ? nc.history.failedLabel
                        : r.is_read
                        ? nc.history.readLabel
                        : nc.history.unreadLabel}
                    </Badge>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
