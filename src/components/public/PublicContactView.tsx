"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Clock, ExternalLink, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import type { PublicSiteContentMap } from "@/lib/db/public";
import { useI18n } from "@/components/providers/I18nProvider";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/primitives";
import { RevealOnScroll } from "@/components/animation/MotionPrimitives";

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
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
      <PageHeader
        title={t.pub.contact.title}
        subtitle={t.pub.contact.subtitle}
        badge={
          <Badge variant="gold">
            <Phone className="h-3 w-3" aria-hidden="true" />
            <span>{t.brand.shortName}</span>
          </Badge>
        }
      />

      {!hasAny ? (
        <Card>
          <EmptyState
            icon={<Phone className="h-5 w-5" />}
            title={t.pub.contact.notConfiguredTitle}
            description={t.pub.contact.notConfiguredBody}
          />
        </Card>
      ) : (
        <RevealOnScroll className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {phone && (
            <a
              href={`tel:${phone.replace(/[^\d+]/g, "")}`}
              className="group svc-card-artistic flex items-start gap-4 p-5 sm:p-6 svc-focus"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#E0E7FF] text-[#0B1B5B] transition-transform group-hover:scale-105">
                <Phone className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#64748B]">{t.pub.contact.phone}</p>
                <p className="mt-1 text-base font-extrabold text-[#0B1B5B] group-hover:text-[#1D4ED8] svc-num">
                  {phone}
                </p>
              </div>
            </a>
          )}
          {email && (
            <a
              href={`mailto:${email}`}
              className="group svc-card-artistic flex items-start gap-4 p-5 sm:p-6 svc-focus"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#EDE9FE] text-[#6D28D9] transition-transform group-hover:scale-105">
                <Mail className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#64748B]">{t.pub.contact.email}</p>
                <p className="mt-1 text-sm font-extrabold text-[#0F172A] break-all group-hover:text-[#6D28D9]">
                  {email}
                </p>
              </div>
            </a>
          )}
          {address && (
            <Card className="flex items-start gap-4 p-5 sm:p-6 sm:col-span-2">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FEF3C7] text-[#B45309]">
                <MapPin className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#64748B]">{t.pub.contact.address}</p>
                <p className="mt-1 text-sm font-semibold leading-relaxed text-[#0F172A]">{address}</p>
              </div>
            </Card>
          )}
          {timings && (
            <Card className="flex items-start gap-4 p-5 sm:p-6">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#ECFDF5] text-[#047857]">
                <Clock className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#64748B]">{t.pub.contact.timings}</p>
                <p className="mt-1 text-sm font-semibold text-[#0F172A]">{timings}</p>
              </div>
            </Card>
          )}
          {(mapsUrl || whatsappUrl) && (
            <Card className="flex flex-wrap items-center gap-3 p-5 sm:p-6">
              {mapsUrl && (
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-svc-gradient px-5 text-xs font-bold text-white transition-all hover:brightness-110 svc-focus"
                >
                  <ExternalLink className="h-4 w-4 text-[#F4B400]" aria-hidden="true" />
                  <span>{t.pub.contact.mapsLink}</span>
                </a>
              )}
              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#059669] px-5 text-xs font-bold text-white transition-colors hover:bg-[#047857] svc-focus"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span>{t.pub.contact.whatsapp}</span>
                </a>
              )}
            </Card>
          )}
        </RevealOnScroll>
      )}

      {/* Admission & Courses Quick Strip */}
      <RevealOnScroll>
        <div className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-[#E2E8F0] bg-svc-gradient-deep px-6 py-6 text-center text-white sm:flex-row sm:text-left">
          <div className="space-y-1">
            <p className="text-base font-extrabold">{t.admission.title}</p>
            <p className="text-xs text-[#FDE68A] italic">&ldquo;{t.brand.slogan}&rdquo;</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 shrink-0">
            <Link
              href="/courses"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 text-xs font-bold text-white transition-colors hover:bg-white/18 svc-focus"
            >
              <span>{t.pub.hero.exploreCourses}</span>
            </Link>
            <Link
              href="/admission"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-b from-[#FDE047] via-[#F4B400] to-[#E5A400] px-5 text-xs font-bold text-[#0B1B5B] ring-1 ring-inset ring-white/40 transition-all hover:brightness-105 svc-focus"
            >
              <span>{t.admission.title}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </RevealOnScroll>
    </div>
  );
}
