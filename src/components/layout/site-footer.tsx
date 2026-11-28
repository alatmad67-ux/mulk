import Link from "next/link";
import { cacheLife } from "next/cache";
import { MulkLogo } from "@/components/brand/mulk-logo";

export async function SiteFooter() {
  "use cache";
  cacheLife("max");
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-line bg-surface/60 pb-24 md:pb-10">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2 space-y-3">
            <MulkLogo size="md" showTagline />
            <p className="max-w-md text-sm leading-relaxed text-ink-secondary">
              منصة عقارية تجارية متخصصة في كربلاء المقدسة، تجمع بين وضوح العرض،
              مراجعة جميع الإعلانات، اعتماد المكاتب الموثوقة، وتجربة سلسة على
              الهاتف والحاسوب.
            </p>
          </div>

          <div className="space-y-2.5">
            <h4 className="text-sm font-semibold text-ink">تصفح المنصة</h4>
            <ul className="space-y-2 text-sm text-ink-secondary">
              <li>
                <Link href="/properties" className="hover:text-gold transition-colors">
                  العقارات المتاحة
                </Link>
              </li>
              <li>
                <Link href="/offices" className="hover:text-gold transition-colors">
                  المكاتب العقارية المعتمدة
                </Link>
              </li>
              <li>
                <Link href="/request-property" className="hover:text-gold transition-colors">
                  اطلب عقاراً
                </Link>
              </li>
              <li>
                <Link href="/packages" className="hover:text-gold transition-colors">
                  الباقات والتصوير الاحترافي
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h4 className="text-sm font-semibold text-ink">الحسابات والإدارة</h4>
            <ul className="space-y-2 text-sm text-ink-secondary">
              <li>
                <Link href="/auth/login" className="hover:text-gold transition-colors">
                  تسجيل الدخول
                </Link>
              </li>
              <li>
                <Link href="/auth/register" className="hover:text-gold transition-colors">
                  إنشاء حساب جديد
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="hover:text-gold transition-colors">
                  لوحة التحكم
                </Link>
              </li>
              <li>
                <Link href="/profile" className="hover:text-gold transition-colors">
                  الإعدادات وتثبيت التطبيق
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-2 border-t border-line pt-6 text-xs text-ink-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© {currentYear} مُلك | عقارات كربلاء المقدسة. جميع الحقوق محفوظة.</p>
          <p>مراجعة إعلانية صارمة · مكاتب معتمدة · تطبيق ويب تقدمي (PWA)</p>
        </div>
      </div>
    </footer>
  );
}
