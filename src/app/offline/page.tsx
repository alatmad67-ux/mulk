import Link from "next/link";
import { WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function OfflinePage() {
  return (
    <div className="mx-auto max-w-lg px-4 py-20">
      <Card className="text-center space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gold-soft text-gold">
          <WifiOff className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-bold text-ink">
          أنت غير متصل بالإنترنت حالياً
        </h1>
        <p className="text-sm leading-relaxed text-ink-secondary">
          تعذر تحميل أحدث البيانات العقارية من منصة مُلك. يرجى التحقق من اتصال
          الشبكة ثم إعادة المحاولة.
        </p>
        <div className="pt-2">
          <Link href="/">
            <Button variant="primary">العودة إلى الرئيسية</Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
