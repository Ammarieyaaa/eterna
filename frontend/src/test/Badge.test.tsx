import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Badge } from "@/components/Badge";

describe("Badge", () => {
  it.each([
    ["valide", "Validé"],
    ["non-relu", "Non relu"],
    ["bloque", "Bloqué"],
    ["en-traitement", "En traitement"],
  ] as const)("affiche le libellé de l'état %s", (etat, libelle) => {
    render(<Badge etat={etat} />);
    expect(screen.getByText(libelle)).toBeInTheDocument();
  });

  it("n'utilise le rouge que pour « Bloqué »", () => {
    for (const etat of ["valide", "non-relu", "en-traitement", "neutre"] as const) {
      const { container, unmount } = render(<Badge etat={etat}>x</Badge>);
      expect(container.innerHTML).not.toContain("erreur");
      unmount();
    }
    const { container } = render(<Badge etat="bloque" />);
    expect(container.innerHTML).toContain("bg-erreur");
  });
});
