import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Building2 } from "lucide-react";
import { fetchActiveOfficeBySlug } from "@/lib/data/public-queries";
import { OfficePublicView } from "@/components/offices/office-public-view";
import { EmptyState } from "@/components/ui/empty-state";

export async function generateMetadata({
  params,
}: PageProps<"/offices/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const decodedSlug = decodeURIComponent(slug);
  const result = await fetchActiveOfficeBySlug(decodedSlug);
  const office = result.data.office;

  if (!office) {
    return {
      title: "المكتب العقاري | مُلك",
      robots: { index: false, follow: false },
    };
  }

  const canonicalPath = `/o/${encodeURIComponent(office.slug)}`;
  const description =
    office.bio?.slice(0, 160) ||
    `مكتب عقاري معتمد في كربلاء المقدسة — ${office.district}. تصفح عقارات ${office.name} على منصة مُلك.`;
  const imageUrl = office.coverUrl || office.logoUrl || "/brand/mulk-logo.jpg";

  return {
    title: office.name,
    description,
    alternates: { canonical: canonicalPath },
    openGraph: {
      title: `${office.name} | مُلك`,
      description,
      url: `https://mulk-kb.vercel.app${canonicalPath}`,
      type: "profile",
      locale: "ar_IQ",
      images: [{ url: imageUrl, alt: office.name }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${office.name} | مُلك`,
      description,
      images: [imageUrl],
    },
  };
}

async function OfficeProfileContent({
  paramsPromise,
}: {
  paramsPromise: Promise<{ slug: string }>;
}) {
  const { slug } = await paramsPromise;
  const decodedSlug = decodeURIComponent(slug);
  const result = await fetchActiveOfficeBySlug(decodedSlug);

  if (!result.configured) {
    return (
      <EmptyState
        icon={<Building2 className="h-6 w-6" />}
        title="صفحة المكتب غير متوفرة مؤقتاً"
        description="يرجى تحديث الصفحة بعد قليل لعرض بيانات المكتب المعتمدة وعقاراته."
      />
    );
  }

  const { office, listings, redirectedFromOldSlug } = result.data;
  if (!office) {
    notFound();
  }

  if (redirectedFromOldSlug) {
    redirect(`/o/${encodeURIComponent(office.slug)}`);
  }

  return <OfficePublicView office={office} listings={listings} />;
}

export default function OfficeProfilePage(props: PageProps<"/offices/[slug]">) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:py-8 sm:px-6 lg:px-8 pb-24 md:pb-14">
      <Suspense
        fallback={
          <div className="space-y-4">
            <div className="h-44 animate-pulse rounded-3xl bg-surface-muted" />
            <div className="h-64 animate-pulse rounded-3xl bg-surface-muted" />
          </div>
        }
      >
        <OfficeProfileContent paramsPromise={props.params} />
      </Suspense>
    </div>
  );
}
