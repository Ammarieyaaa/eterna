import { cx } from "@/lib/classes";
import { initiales } from "@/lib/utilisateur";

/** Pastille ronde avec les initiales. « encre » : en-tête du site ; « clair » : menus latéraux. */
export function Avatar({ nom, ton = "encre", className }: { nom: string; ton?: "encre" | "clair"; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-full text-petit font-medium",
        ton === "encre" ? "bg-encre text-inverse" : "bg-sureleve text-encre",
        className,
      )}
    >
      {initiales(nom)}
    </span>
  );
}
