import Link from "next/link";
import { useTranslations } from "next-intl";
import { cx } from "@/lib/classes";

type Props = {
  /** Lien de destination ; sans href, le logo n'est pas cliquable. */
  href?: string;
  /** Nom accessible du lien (« Eterna, accueil »…). */
  libelle?: string;
  /** Symbole sans le mot « eterna » (en-tête de l'accueil). Le nom reste lu par les lecteurs d'écran. */
  symboleSeul?: boolean;
  className?: string;
};

/** Symbole Eterna : infini formé de deux bobines de film, point rouge « REC ». */
export function SymboleEterna({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 72 30"
      width="72"
      height="30"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <path
        d="M36 15L36.852 15.852L37.716 16.704L38.58 17.556L39.468 18.396L40.368 19.224L41.292 20.04L42.252 20.832L43.236 21.612L44.256 22.356L45.324 23.076L46.44 23.748L47.592 24.384L48.804 24.948L50.076 25.452L51.384 25.884L52.752 26.208L54.168 26.436L55.62 26.532L57.108 26.496L58.608 26.304L60.108 25.944L61.584 25.404L63 24.672L64.332 23.76L65.544 22.644L66.6 21.36L67.464 19.92L68.112 18.36L68.508 16.704L68.64 15L68.508 13.296L68.112 11.64L67.464 10.08L66.6 8.64L65.544 7.356L64.332 6.24L63 5.328L61.584 4.596L60.108 4.056L58.608 3.696L57.108 3.504L55.62 3.468L54.168 3.564L52.752 3.792L51.384 4.116L50.076 4.548L48.804 5.052L47.592 5.616L46.44 6.252L45.324 6.924L44.256 7.644L43.236 8.388L42.252 9.168L41.292 9.96L40.368 10.776L39.468 11.604L38.58 12.444L37.716 13.296L36.852 14.148L36 15ZM36 15L35.148 14.148L34.284 13.296L33.42 12.444L32.532 11.604L31.632 10.776L30.708 9.96L29.748 9.168L28.764 8.388L27.744 7.644L26.676 6.924L25.56 6.252L24.408 5.616L23.196 5.052L21.924 4.548L20.616 4.116L19.248 3.792L17.832 3.564L16.38 3.468L14.892 3.504L13.392 3.696L11.892 4.056L10.416 4.596L9 5.328L7.668 6.24L6.456 7.356L5.4 8.64L4.536 10.08L3.888 11.64L3.492 13.296L3.36 15L3.492 16.704L3.888 18.36L4.536 19.92L5.4 21.36L6.456 22.644L7.668 23.76L9 24.672L10.416 25.404L11.892 25.944L13.392 26.304L14.892 26.496L16.38 26.532L17.832 26.436L19.248 26.208L20.616 25.884L21.924 25.452L23.196 24.948L24.408 24.384L25.56 23.748L26.676 23.076L27.744 22.356L28.764 21.612L29.748 20.832L30.708 20.04L31.632 19.224L32.532 18.396L33.42 17.556L34.284 16.704L35.148 15.852L36 15Z"
        stroke="var(--color-encre)"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {[16.08, 55.92].map((cx) => (
        <g key={cx} fill="var(--color-encre)">
          <circle cx={cx} cy="15" r="6.72" fill="none" stroke="var(--color-encre)" strokeWidth="1.08" />
          <circle cx={cx} cy="11.28" r="1.2" />
          <circle cx={cx + 3.54} cy="13.85" r="1.2" />
          <circle cx={cx + 2.18} cy="18.01" r="1.2" />
          <circle cx={cx - 2.18} cy="18.01" r="1.2" />
          <circle cx={cx - 3.54} cy="13.85" r="1.2" />
          <circle cx={cx} cy="15" r="1.08" />
        </g>
      ))}
      {/* Point « REC » : un des seuls usages autorisés du rouge. */}
      <circle cx="68.4" cy="3.24" r="1.68" fill="var(--color-rec)" />
    </svg>
  );
}

export function Logo({ href, libelle, symboleSeul = false, className }: Props) {
  const t = useTranslations("commun");
  const contenu = (
    <>
      <SymboleEterna className="h-[30px] w-[72px] shrink-0" />
      {!symboleSeul && <span className="font-logo text-[22px] leading-none font-semibold text-encre">eterna</span>}
    </>
  );
  const classes = cx("inline-flex items-center gap-2.5 rounded-md", className);
  if (!href) return <span className={classes}>{contenu}</span>;
  return (
    <Link href={href} aria-label={libelle ?? t("logo_accueil")} className={classes}>
      {contenu}
    </Link>
  );
}
