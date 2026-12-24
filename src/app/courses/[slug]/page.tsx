import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { getPublicCourseBySlug, getPublicSiteContent } from "@/lib/db/public";
import { PublicShell } from "@/components/public/PublicShell";
import { PublicCourseDetailView } from "@/components/public/PublicCourseDetailView";

export default async function CourseDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await getPublicCourseBySlug(slug);
  if (!data) notFound();

  const [user, siteContent] = await Promise.all([getCurrentUser(), getPublicSiteContent()]);

  return (
    <PublicShell sessionRole={user?.role ?? null} siteContent={siteContent}>
      <PublicCourseDetailView course={data.course} subjects={data.subjects} />
    </PublicShell>
  );
}
