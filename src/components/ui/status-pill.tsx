import { Badge } from "@/components/ui/badge";
import type {
  AvailabilityStatus,
  ModerationStatus,
  OfficeStatus,
} from "@/types/domain";

const MODERATION_META: Record<
  ModerationStatus,
  { label: string; tone: "neutral" | "warning" | "success" | "danger" }
> = {
  draft: { label: "مسودة", tone: "neutral" },
  pending_review: { label: "قيد المراجعة", tone: "warning" },
  approved: { label: "منشور ومعتمد", tone: "success" },
  rejected: { label: "مرفوض", tone: "danger" },
  changes_requested: { label: "يتطلب تعديلاً", tone: "warning" },
};

const AVAILABILITY_META: Record<
  AvailabilityStatus,
  { label: string; tone: "success" | "warning" | "navy" | "neutral" }
> = {
  available: { label: "متاح", tone: "success" },
  reserved: { label: "محجوز", tone: "warning" },
  sold: { label: "مباع", tone: "navy" },
  rented: { label: "مؤجر", tone: "navy" },
  archived: { label: "مؤرشف", tone: "neutral" },
};

const OFFICE_META: Record<
  OfficeStatus,
  { label: string; tone: "warning" | "success" | "danger" }
> = {
  pending_approval: { label: "بانتظار موافقة الإدارة", tone: "warning" },
  active: { label: "مكتب معتمد", tone: "success" },
  suspended: { label: "موقوف", tone: "danger" },
  rejected: { label: "مرفوض", tone: "danger" },
};

export function ModerationPill({ status }: { status: ModerationStatus }) {
  const meta = MODERATION_META[status];
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}

export function AvailabilityPill({ status }: { status: AvailabilityStatus }) {
  const meta = AVAILABILITY_META[status];
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}

export function OfficeStatusPill({ status }: { status: OfficeStatus }) {
  const meta = OFFICE_META[status];
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}
