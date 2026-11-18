import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { NavigationArchiveur } from "@/components/NavigationArchiveur";
import { seDeconnecter } from "@/components/deconnexion";

vi.mock("next/navigation", () => ({ usePathname: () => "/archiveur" }));
vi.mock("@/components/deconnexion", () => ({ seDeconnecter: vi.fn() }));

const amel = { id: "1", nom: "Amel Haddad", courriel: "amel@exemple.com", role: "archiveur" as const };

describe("NavigationArchiveur", () => {
  it("propose « Se déconnecter » dans le menu de gauche (au-dessus de 1024 px, l'en-tête est caché)", async () => {
    const utilisateur = userEvent.setup();
    render(<NavigationArchiveur utilisateur={amel} />);
    await utilisateur.click(screen.getByRole("button", { name: "Se déconnecter" }));
    expect(seDeconnecter).toHaveBeenCalledOnce();
    expect(screen.getByRole("link", { name: /Amel Haddad/ })).toHaveAttribute("href", "/archiveur/parametres");
  });
});
