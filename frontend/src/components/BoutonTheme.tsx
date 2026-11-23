"use client";

import { Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { cx } from "@/lib/classes";
import { CLE_THEME } from "@/lib/theme";

/** Bouton clair / sombre des en-têtes. Le choix est retenu dans le navigateur. */
export function BoutonTheme({ className }: { className?: string }) {
  const t = useTranslations("commun.theme");
  const [sombre, setSombre] = useState(false);

  // Au montage : lire l'état déjà posé par SCRIPT_THEME (le serveur ne le connaît pas).
  useEffect(() => {
    setSombre(document.documentElement.dataset.theme === "sombre");
  }, []);

  function basculer() {
    const suivant = !sombre;
    setSombre(suivant);
    if (suivant) document.documentElement.dataset.theme = "sombre";
    else delete document.documentElement.dataset.theme;
    try {
      localStorage.setItem(CLE_THEME, suivant ? "sombre" : "clair");
    } catch {
      // Stockage indisponible (navigation privée stricte) : le mode vaut pour cette page seulement.
    }
  }

  return (
    <button
      type="button"
      onClick={basculer}
      aria-pressed={sombre}
      aria-label={t("mode_sombre")}
      title={sombre ? t("passer_clair") : t("passer_sombre")}
      className={cx(
        "inline-flex size-10 shrink-0 items-center justify-center rounded-full text-secondaire transition-colors hover:bg-sureleve hover:text-encre",
        className,
      )}
    >
      {sombre ? (
        <Sun aria-hidden="true" className="size-5" strokeWidth={1.75} />
      ) : (
        <Moon aria-hidden="true" className="size-5" strokeWidth={1.75} />
      )}
    </button>
  );
}
