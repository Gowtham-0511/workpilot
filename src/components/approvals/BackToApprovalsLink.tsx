import Link from "next/link";
import { ArrowLeft } from "lucide-react";

/** Returns from the Delegate and History pages to the Approval Center. */
export default function BackToApprovalsLink() {
  return (
    <Link
      href="/dashboard/approvals"
      className="inline-flex w-fit items-center gap-1.5 rounded-lg px-2 py-1 -ml-2 text-xs font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <ArrowLeft className="size-4" aria-hidden />
      Back to Approvals
    </Link>
  );
}
