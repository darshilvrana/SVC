"use client";

import React from "react";
import { Phone, Mail, MapPin, Clock, ExternalLink, MessageCircle } from "lucide-react";
import type { PublicSiteContentMap } from "@/lib/db/public";
import { useI18n } from "@/components/providers/I18nProvider";
import { Card, EmptyState, PageHeader } from "@/components/ui/primitives";

export function PublicContactView({ siteContent }: { siteContent: PublicSiteContentMap }) {
  const { t, locale } = useI18n();

  const pick = (k: string) => siteContent[k]?.[locale] || siteContent[k]?.en || "";
  const phone = pick("contactPhone");
  const email = pick("contactEmail");
  const address = pick("contactAddress");
  const timings = pick("officeTimings");
  const mapsUrl = pick("mapsUrl");
  const whatsappUrl = pick("whatsappUrl");

  const hasAny = Boolean(phone || email || address || timings || mapsUrl || whatsappUrl);

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 space-y-6">
      <PageHeader title={t.pub.contact.title} subtitle={t.pub.contact.subtitle} />

      {!hasAny ? (
        <Card>
          <EmptyState
            icon={<Phone className="h-5 w-5" />}
            title={t.pub.contact.notConfiguredTitle}
            description={t.pub.contact.notConfiguredBody}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {phone && (
            <Card className="flex items-start gap-3 p-5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E0E7FF] text-[#0B1B5B]">
                <Phone className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-medium text-[#64748B]">{t.pub.contact.phone}</p>
                <p className="mt-1 text-sm font-bold text-[#0F172A]">{phone}</p>
              </div>
            </Card>
          )}
          {email && (
            <Card className="flex items-start gap-3 p-5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EDE9FE] text-[#6D28D9]">
                <Mail className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-medium text-[#64748B]">{t.pub.contact.email}</p>
                <p className="mt-1 text-sm font-bold text-[#0F172A] break-all">{email}</p>
              </div>
            </Card>
          )}
          {address && (
            <Card className="flex items-start gap-3 p-5 sm:col-span-2">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#B45309]">
                <MapPin className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-medium text-[#64748B]">{t.pub.contact.address}</p>
                <p className="mt-1 text-sm font-semibold text-[#0F172A]">{address}</p>
              </div>
            </Card>
          )}
          {timings && (
            <Card className="flex items-start gap-3 p-5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ECFDF5] text-[#047857]">
                <Clock className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-medium text-[#64748B]">{t.pub.contact.timings}</p>
                <p className="mt-1 text-sm font-semibold text-[#0F172A]">{timings}</p>
              </div>
            </Card>
          )}
          {(mapsUrl || whatsappUrl) && (
            <Card className="flex flex-wrap items-center gap-3 p-5">
              {mapsUrl && (
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#0B1B5B] px-4 text-xs font-bold text-white hover:bg-[#132A7A]"
                >
                  <ExternalLink className="h-4 w-4 text-[#F4B400]" />
                  <span>{t.pub.contact.mapsLink}</span>
                </a>
              )}
              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#059669] px-4 text-xs font-bold text-white hover:bg-[#047857]"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>{t.pub.contact.whatsapp}</span>
                </a>
              )}
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
