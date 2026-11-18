import { LienBouton } from "@/components/Bouton";
import { EtatEcran } from "@/components/EtatEcran";

// Tableau de bord provisoire : l'écran complet est le ticket C1.
export default function TableauDeBordArchiveur() {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-h1 font-semibold">Tableau de bord</h1>
        <LienBouton href="/archiveur/deposer">Déposer une archive</LienBouton>
      </div>
      <EtatEcran etat="vide" message="Le tableau de bord arrive avec le ticket C1." />
    </div>
  );
}
