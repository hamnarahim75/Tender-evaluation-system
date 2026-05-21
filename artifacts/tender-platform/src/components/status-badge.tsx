import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function TenderStatusBadge({ status }: { status?: string }) {
  if (!status) return null;
  const variants: Record<string, string> = {
    pending: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/50 dark:text-amber-300 dark:border-amber-800",
    processing: "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/50 dark:text-blue-300 dark:border-blue-800",
    completed: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-900/50 dark:text-emerald-300 dark:border-emerald-800",
    failed: "bg-red-100 text-red-800 border-red-200 dark:bg-red-900/50 dark:text-red-300 dark:border-red-800",
  };
  const variant = variants[status.toLowerCase()] || "bg-gray-100 text-gray-800 border-gray-200";
  return <Badge variant="outline" className={cn("capitalize font-semibold tracking-wide", variant)}>{status}</Badge>;
}

export function BidderStatusBadge({ status }: { status?: string }) {
  if (!status) return null;
  const variants: Record<string, string> = {
    pending: "bg-gray-100 text-gray-800 border-gray-200 dark:bg-gray-800 dark:text-gray-300",
    processing: "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/50 dark:text-blue-300",
    eligible: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-900/50 dark:text-emerald-300",
    not_eligible: "bg-red-100 text-red-800 border-red-200 dark:bg-red-900/50 dark:text-red-300",
    needs_review: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/50 dark:text-amber-300",
  };
  const variant = variants[status.toLowerCase()] || "bg-gray-100 text-gray-800";
  const label = status.replace("_", " ");
  return <Badge variant="outline" className={cn("capitalize font-semibold tracking-wide", variant)}>{label}</Badge>;
}

export function CriterionCategoryBadge({ category }: { category?: string }) {
  if (!category) return null;
  const variants: Record<string, string> = {
    technical: "bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-900/50 dark:text-indigo-300",
    financial: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-900/50 dark:text-emerald-300",
    compliance: "bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-900/50 dark:text-purple-300",
  };
  const variant = variants[category.toLowerCase()] || "bg-gray-100 text-gray-800";
  return <Badge variant="outline" className={cn("capitalize font-semibold tracking-wide", variant)}>{category}</Badge>;
}
