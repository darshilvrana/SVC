"use client";

import React from "react";
import { BookOpen, Users } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/primitives";

export function PortalFoundationView({
  portal,
  userName,
}: {
  portal: "teacher" | "parent";
  userName: string;
}) {
  const { t } = useI18n();
  const copy = portal === "teacher" ? t.portals.teacher : t.portals.parent;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${copy.welcome} — ${userName}`}
        subtitle={copy.subtitle}
        badge={<Badge variant={portal === "teacher" ? "purple" : "gold"}>{copy.label}</Badge>}
      />
      <Card>
        <EmptyState
          icon={portal === "teacher" ? <BookOpen className="h-5 w-5" /> : <Users className="h-5 w-5" />}
          title={copy.emptyTitle}
          description={copy.emptyBody}
        />
      </Card>
    </div>
  );
}
