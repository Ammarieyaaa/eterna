import { Info } from "lucide-react";
import { cx } from "@/lib/classes";

/** Mention de transparence (voir `lib/transparence.ts`) : petite, discrète, toujours lisible. */
export function MentionIA({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={cx("flex items-start gap-2 text-petit text-secondaire", className)}>
      <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
      <span>{children}</span>
    </p>
  );
}
