import { EtatEcran } from "@/components/EtatEcran";

// Tableau de bord provisoire : l'écran complet est le ticket D1.
export default function TableauDeBordAdmin() {
  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-h1 font-semibold">Tableau de bord</h1>
      <EtatEcran etat="vide" message="Le tableau de bord de l'équipe arrive avec le ticket D1." />
    </div>
  );
}
