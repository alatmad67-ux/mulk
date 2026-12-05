import Link from "next/link";
import { cacheLife } from "next/cache";
import { MulkLogo } from "@/components/brand/mulk-logo";

export async function SiteFooter() {
  "use cache";
  cacheLife("max");
  const currentYear = new Date().getFullYear();

  return (
    <footer className="hidden md:block border-t border-line bg-surface/60 pb-8">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-5">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <MulkLogo size="sm" showTagline />

          <nav
            aria-label="روابط المنصة"
            className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm font-medium text-ink-secondary"
          >
            <Link href="/properties" className="hover:text-gold transition-colors">
              العقارات
            </Link>
            <Link href="/offices" className="hover:text-gold transition-colors">
              المكاتب المعتمدة
            </Link>
            <Link href="/request-property" className="hover:text-gold transition-colors">
              اطلب عقاراً
            </Link>
            <Link href="/packages" className="hover:text-gold transition-colors">
              الباقات
            </Link>
            <Link href="/conversations" className="hover:text-gold transition-colors">
              تواصل مع الإدارة
            </Link>
            <Link href="/profile" className="hover:text-gold transition-colors">
              الحساب والإعدادات
            </Link>
          </nav>
        </div>

        <div className="flex flex-col gap-1.5 border-t border-line pt-4 text-xs text-ink-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© {currentYear} مُلك | عقارات كربلاء المقدسة. جميع الحقوق محفوظة.</p>
          <p>التواصل والمراسلات متاحة مباشرة عبر نظام المحادثات داخل المنصة.</p>
        </div>
      </div>
    </footer>
  );
}
