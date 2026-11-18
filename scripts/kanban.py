#!/usr/bin/env python3
"""Tickets et tableau Kanban d'Eterna.

Lit les tickets de docs/tickets/*.md et les synchronise avec GitHub :
labels, milestones, issues, projet GitHub (tableau Kanban) et ses champs.

Commandes :
  verifier                         contrôle les fichiers de tickets (sans réseau)
  creer --dry-run                  montre ce qui serait créé (sans réseau)
  creer                            crée ou complète tout sur GitHub ; peut être relancé sans risque
  statut <ID|n° issue> <statut>    déplace une carte : "À faire", "En cours", "En revue", "Fait", "Perspective"
  prets                            tickets ouverts dont toutes les dépendances sont fermées
  id-depuis-branche <branche>      donne l'ID du ticket d'une branche (feat/B2-resultats → B2)

Prérequis pour les commandes réseau : gh connecté avec les droits repo et project.
  gh auth login
  gh auth refresh -s project
Aucune dépendance Python à installer.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
import time
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
DOSSIER = RACINE / "docs" / "tickets"
TITRE_PROJET = "Eterna"
PAUSE = 0.8  # secondes entre deux écritures, pour rester sous les limites anti-abus de GitHub

LABELS = {
    "prototype": ("0E8A16", "Prototype démontrable"),
    "éthique": ("5319E7", "Droits, consentement, transparence"),
    "langues": ("1D76DB", "Derja, arabe, français, sous-titres"),
    "pitch": ("FBCA04", "Pitch et démo"),
    "business": ("D93F0B", "Modèle économique"),
    "retours-workshops": ("C5DEF5", "Retours des mentors et des ateliers"),
    "front": ("BFD4F2", "Interface Next.js"),
    "back": ("C2E0C6", "API FastAPI"),
    "ia": ("F9D0C4", "Pipeline IA (worker)"),
    "ci-cd": ("24292F", "Intégration et déploiement continus"),
    "admin": ("E99695", "Espace admin"),
}
MILESTONES = {
    "Demi-finale – 21 nov": "2026-11-21T23:59:59Z",
    "Finale – 25 nov": "2026-11-25T23:59:59Z",
}
JALON_PAR_PRIORITE = {"P0": "Demi-finale – 21 nov", "P1": "Finale – 25 nov"}
STATUTS = [
    ("À faire", "GRAY", "Prêt à prendre"),
    ("En cours", "YELLOW", "Quelqu'un travaille dessus"),
    ("En revue", "ORANGE", "PR ouverte, en attente de relecture"),
    ("Fait", "GREEN", "Fusionné dans main"),
    ("Perspective", "PURPLE", "Après le hackathon"),
]
ALIAS = {
    "À faire": ["à faire", "todo"],
    "En cours": ["en cours", "in progress"],
    "En revue": ["en revue", "in review"],
    "Fait": ["fait", "done"],
    "Perspective": ["perspective", "backlog"],
}
REPLI = {"En revue": "En cours", "Perspective": "À faire"}
CHAMPS_CHOIX = {
    "Priorité": ["P0", "P1", "Perspective"],
    "Domaine": ["CI/CD", "Socle", "Pipeline IA", "API", "Interface", "Admin", "Mesures"],
}
CHAMPS_TEXTE = ["Branche"]
OBLIGATOIRES = ["id", "ordre", "titre", "type", "domaine", "labels", "priorite", "branche"]
MOTIF_ID = r"(?:CI|CD|S|P|M)-\d{2}|[A-D]\d{1,2}"
TYPES_BRANCHE = ["feat", "fix", "ci", "chore", "docs", "mesure"]


# ---------------------------------------------------------------- tickets (fichiers)


class Ticket:
    def __init__(self, chemin: Path):
        texte = chemin.read_text(encoding="utf-8")
        m = re.match(r"^---\n(.*?)\n---\n(.*)$", texte, re.S)
        if not m:
            raise ValueError(f"{chemin.name} : en-tête « --- » manquant")
        self.chemin = chemin
        self.entete: dict[str, str] = {}
        for ligne in m.group(1).splitlines():
            if not ligne.strip() or ligne.lstrip().startswith("#"):
                continue
            cle, _, valeur = ligne.partition(":")
            self.entete[cle.strip()] = valeur.strip().strip('"')
        self.corps = m.group(2)

    def __getitem__(self, cle: str) -> str:
        return self.entete.get(cle, "")

    def liste(self, cle: str) -> list[str]:
        return [x.strip() for x in self[cle].split(",") if x.strip()]

    @property
    def id(self) -> str:
        return self["id"]

    @property
    def ordre(self) -> int:
        return int(self["ordre"] or 999)

    @property
    def titre_issue(self) -> str:
        return f"[{self.id}] {self['titre']}"

    @property
    def jalon(self) -> str | None:
        return JALON_PAR_PRIORITE.get(self["priorite"])

    @property
    def statut_initial(self) -> str:
        return "Perspective" if self["priorite"] == "Perspective" else "À faire"

    @property
    def issue(self) -> int | None:
        return int(self["issue"]) if self["issue"].isdigit() else None

    def corps_issue(self, numero: int | None, depot: str) -> str:
        corps = self.corps.replace("#ISSUE", f"#{numero}" if numero else "#<numéro de cette issue>")
        lien = f"https://github.com/{depot}/blob/main/{self.chemin.relative_to(RACINE).as_posix()}"
        return f"> Fichier du ticket : [{self.chemin.name}]({lien}). Dans Claude Code : `/ticket {self.id}`\n\n{corps.strip()}\n"

    def ecrire_numero(self, numero: int) -> None:
        texte = self.chemin.read_text(encoding="utf-8")
        texte = re.sub(r"^issue:.*$", f"issue: {numero}", texte, count=1, flags=re.M)
        texte = texte.replace("#ISSUE", f"#{numero}")
        self.chemin.write_text(texte, encoding="utf-8")


def charger_tickets() -> list[Ticket]:
    tickets = [Ticket(p) for p in sorted(DOSSIER.glob("*.md")) if p.name != "README.md"]
    return sorted(tickets, key=lambda t: t.ordre)


def verifier(tickets: list[Ticket]) -> list[str]:
    erreurs: list[str] = []
    ids = [t.id for t in tickets]
    for t in tickets:
        nom = t.chemin.name
        for cle in OBLIGATOIRES:
            if not t[cle]:
                erreurs.append(f"{nom} : champ « {cle} » manquant")
        if ids.count(t.id) > 1:
            erreurs.append(f"{nom} : l'ID {t.id} existe deux fois")
        if not re.fullmatch(MOTIF_ID, t.id):
            erreurs.append(f"{nom} : ID {t.id} invalide")
        if not nom.startswith(t.id + "-"):
            erreurs.append(f"{nom} : le nom du fichier doit commencer par « {t.id}- »")
        attendu = rf"(?:{'|'.join(TYPES_BRANCHE)})/{re.escape(t.id)}-[a-z0-9-]+"
        if not re.fullmatch(attendu, t["branche"]):
            erreurs.append(f"{nom} : branche « {t['branche']} » invalide (attendu type/{t.id}-nom-court)")
        if t["priorite"] not in CHAMPS_CHOIX["Priorité"]:
            erreurs.append(f"{nom} : priorité « {t['priorite']} » inconnue")
        if t["domaine"] not in CHAMPS_CHOIX["Domaine"]:
            erreurs.append(f"{nom} : domaine « {t['domaine']} » inconnu")
        for label in t.liste("labels"):
            if label not in LABELS:
                erreurs.append(f"{nom} : label « {label} » inconnu")
        for dep in t.liste("depend_de"):
            if dep not in ids:
                erreurs.append(f"{nom} : dépendance {dep} introuvable")
        if t["maquette"] and not (RACINE / t["maquette"]).exists():
            erreurs.append(f"{nom} : maquette {t['maquette']} introuvable")
        rang = {"P0": 0, "P1": 1, "Perspective": 2}
        for dep in t.liste("depend_de"):
            autre = next((x for x in tickets if x.id == dep), None)
            if autre and rang.get(autre["priorite"], 9) > rang.get(t["priorite"], 9):
                erreurs.append(f"{nom} : {t.id} ({t['priorite']}) dépend de {dep} ({autre['priorite']}), moins prioritaire")
    # cycles de dépendances
    graphe = {t.id: t.liste("depend_de") for t in tickets}

    def visite(noeud: str, pile: list[str]) -> None:
        if noeud in pile:
            erreurs.append("cycle de dépendances : " + " → ".join(pile + [noeud]))
            return
        for suivant in graphe.get(noeud, []):
            visite(suivant, pile + [noeud])

    for noeud in graphe:
        visite(noeud, [])
    return sorted(set(erreurs))


# ---------------------------------------------------------------- GitHub (gh)


def gh(*args: str, entree: str | None = None, en_json: bool = False, tolerer: bool = False):
    entree_args = {"input": entree} if entree is not None else {"stdin": subprocess.DEVNULL}  # jamais de question interactive
    proc = subprocess.run(["gh", *args], capture_output=True, text=True, **entree_args)
    if proc.returncode != 0:
        if tolerer:
            return None
        sys.exit(f"Erreur : gh {' '.join(args[:3])} …\n{proc.stderr.strip()}")
    sortie = proc.stdout.strip()
    return json.loads(sortie) if en_json and sortie else sortie


def depot() -> str:
    if os.environ.get("GH_REPO"):
        return os.environ["GH_REPO"]
    return gh("repo", "view", "--json", "nameWithOwner", "-q", ".nameWithOwner")


def projet(creer: bool = False) -> dict | None:
    """Renvoie {number, id, url, owner}. Utilise PROJET_URL si la variable existe."""
    url = os.environ.get("PROJET_URL", "")
    m = re.search(r"github\.com/(?:users|orgs)/([^/]+)/projects/(\d+)", url)
    if m:
        proprietaire, numero = m.group(1), m.group(2)
        infos = gh("project", "view", numero, "--owner", proprietaire, "--format", "json", en_json=True)
        return {"number": int(numero), "id": infos["id"], "url": infos["url"], "owner": proprietaire}
    proprietaire = depot().split("/")[0]
    liste = gh("project", "list", "--owner", proprietaire, "--format", "json", "--limit", "100", en_json=True)
    for p in (liste or {}).get("projects", []):
        if p["title"] == TITRE_PROJET and not p.get("closed"):
            return {"number": p["number"], "id": p["id"], "url": p["url"], "owner": proprietaire}
    if not creer:
        return None
    p = gh("project", "create", "--owner", proprietaire, "--title", TITRE_PROJET, "--format", "json", en_json=True)
    print(f"Projet créé : {p['url']}")
    return {"number": p["number"], "id": p["id"], "url": p["url"], "owner": proprietaire}


def champs(p: dict) -> dict[str, dict]:
    donnees = gh("project", "field-list", str(p["number"]), "--owner", p["owner"], "--format", "json", "--limit", "100", en_json=True)
    return {c["name"]: c for c in donnees["fields"]}


def option(champ: dict, nom: str) -> str | None:
    voulus = [nom.lower(), *ALIAS.get(nom, [])]
    for o in champ.get("options", []):
        if o["name"].lower() in voulus:
            return o["id"]
    return None


def items(p: dict) -> list[dict]:
    donnees = gh("project", "item-list", str(p["number"]), "--owner", p["owner"], "--format", "json", "--limit", "2000", en_json=True)
    return donnees.get("items", [])


def regler_item(p: dict, item_id: str, champ: dict, valeur: str) -> None:
    base = ["project", "item-edit", "--id", item_id, "--project-id", p["id"], "--field-id", champ["id"]]
    if champ.get("options") is not None and champ["type"] == "ProjectV2SingleSelectField":
        opt = option(champ, valeur)
        if not opt and valeur in REPLI:
            print(f"  (option « {valeur} » absente du champ {champ['name']}, repli sur « {REPLI[valeur]} »)")
            opt = option(champ, REPLI[valeur])
        if not opt:
            print(f"  ! option « {valeur} » introuvable dans le champ {champ['name']}")
            return
        gh(*base, "--single-select-option-id", opt)
    else:
        gh(*base, "--text", valeur)
    time.sleep(PAUSE)


def preparer_projet(p: dict) -> dict[str, dict]:
    """Crée les champs manquants et, sur un projet vide, règle les colonnes du champ Status."""
    existants = champs(p)
    statut = existants.get("Status")
    noms = {o["name"] for o in (statut or {}).get("options", [])}
    if statut and not {s[0] for s in STATUTS} <= noms:
        if not items(p):
            requete = (
                "mutation($champ: ID!, $options: [ProjectV2SingleSelectFieldOptionInput!]) {"
                " updateProjectV2Field(input: {fieldId: $champ, singleSelectOptions: $options}) { clientMutationId } }"
            )
            corps = {
                "query": requete,
                "variables": {
                    "champ": statut["id"],
                    "options": [{"name": n, "color": c, "description": d} for n, c, d in STATUTS],
                },
            }
            if gh("api", "graphql", "--input", "-", entree=json.dumps(corps), tolerer=True) is None:
                print("  ! Impossible de renommer les colonnes par l'API. À faire à la main (voir docs/tickets/README.md).")
            else:
                print("Colonnes du tableau : " + ", ".join(s[0] for s in STATUTS))
        else:
            print("  ! Le projet a déjà des cartes : colonnes laissées telles quelles (correspondance par alias).")
    for nom, options in CHAMPS_CHOIX.items():
        if nom not in existants:
            gh("project", "field-create", str(p["number"]), "--owner", p["owner"], "--name", nom,
               "--data-type", "SINGLE_SELECT", "--single-select-options", ",".join(options))
            print(f"Champ créé : {nom}")
            time.sleep(PAUSE)
    for nom in CHAMPS_TEXTE:
        if nom not in existants:
            gh("project", "field-create", str(p["number"]), "--owner", p["owner"], "--name", nom, "--data-type", "TEXT")
            print(f"Champ créé : {nom}")
            time.sleep(PAUSE)
    return champs(p)


def issues_existantes() -> dict[str, dict]:
    donnees = gh("issue", "list", "--state", "all", "--limit", "1000", "--json", "number,title,state,url", en_json=True) or []
    resultat = {}
    for i in donnees:
        m = re.match(rf"^\[({MOTIF_ID})\]", i["title"])
        if m:
            resultat[m.group(1)] = i
    return resultat


def dernier_numero(nom_depot: str) -> int:
    donnees = gh("api", f"repos/{nom_depot}/issues?state=all&per_page=1&sort=created&direction=desc", en_json=True)
    return donnees[0]["number"] if donnees else 0


# ---------------------------------------------------------------- commandes


def cmd_verifier(_args) -> int:
    tickets = charger_tickets()
    erreurs = verifier(tickets)
    for e in erreurs:
        print("✗", e)
    if erreurs:
        return 1
    compte = {p: sum(t["priorite"] == p for t in tickets) for p in CHAMPS_CHOIX["Priorité"]}
    print(f"✓ {len(tickets)} tickets valides : " + ", ".join(f"{n} {p}" for p, n in compte.items()))
    return 0


def cmd_creer(args) -> int:
    tickets = charger_tickets()
    erreurs = verifier(tickets)
    if erreurs:
        print("\n".join("✗ " + e for e in erreurs))
        return 1

    if args.dry_run:
        print(f"{'#':>3}  {'ID':<6} {'Priorité':<11} {'Statut':<12} {'Milestone':<21} {'Labels':<26} Titre / branche")
        for t in tickets:
            print(f"{t.ordre:>3}  {t.id:<6} {t['priorite']:<11} {t.statut_initial:<12} {t.jalon or '—':<21} "
                  f"{','.join(t.liste('labels')):<26} {t['titre']}\n{'':>63}{t['branche']}")
        print(f"\n{len(tickets)} issues, {len(LABELS)} labels, {len(MILESTONES)} milestones, "
              f"un projet « {TITRE_PROJET} » avec les champs Status, Priorité, Domaine, Branche.")
        print("Rien n'a été créé (--dry-run).")
        return 0

    nom_depot = depot()
    print(f"Dépôt : {nom_depot}")

    for nom, (couleur, description) in LABELS.items():
        gh("label", "create", nom, "--color", couleur, "--description", description, "--force")
    print(f"Labels : {len(LABELS)}")

    jalons = {m["title"] for m in gh("api", f"repos/{nom_depot}/milestones?state=all&per_page=100", en_json=True) or []}
    for titre, echeance in MILESTONES.items():
        if titre not in jalons:
            gh("api", f"repos/{nom_depot}/milestones", "-f", f"title={titre}", "-f", f"due_on={echeance}")
            time.sleep(PAUSE)
    print(f"Milestones : {', '.join(MILESTONES)}")

    p = projet(creer=True)
    gh("project", "link", str(p["number"]), "--owner", p["owner"], "--repo", nom_depot, tolerer=True)
    les_champs = preparer_projet(p)
    if gh("variable", "set", "PROJET_URL", "--body", p["url"], tolerer=True) is None:
        print(f"  ! Variable PROJET_URL non posée (droits admin du dépôt nécessaires) : gh variable set PROJET_URL --body {p['url']}")

    deja = issues_existantes()
    dans_projet = {str(i.get("content", {}).get("url", "")) for i in items(p)}
    prochain = dernier_numero(nom_depot) + 1
    for t in tickets:
        if t.id in deja:
            numero, url = deja[t.id]["number"], deja[t.id]["url"]
            print(f"= {t.titre_issue} existe déjà (#{numero})")
        else:
            cmd = ["issue", "create", "--title", t.titre_issue, "--body-file", "-"]
            for label in t.liste("labels"):
                cmd += ["--label", label]
            if t.jalon:
                cmd += ["--milestone", t.jalon]
            url = gh(*cmd, entree=t.corps_issue(prochain, nom_depot)).splitlines()[-1]
            numero = int(url.rstrip("/").split("/")[-1])
            if numero != prochain:  # quelqu'un a créé une issue ou une PR entre-temps
                gh("issue", "edit", str(numero), "--body-file", "-", entree=t.corps_issue(numero, nom_depot))
            prochain = numero + 1
            print(f"+ #{numero} {t.titre_issue}")
            time.sleep(PAUSE)
        if t.issue != numero:
            t.ecrire_numero(numero)
        if url in dans_projet:
            continue  # carte déjà sur le tableau : on ne touche pas à son statut
        item = gh("project", "item-add", str(p["number"]), "--owner", p["owner"], "--url", url, "--format", "json", en_json=True)
        time.sleep(PAUSE)
        regler_item(p, item["id"], les_champs["Status"], t.statut_initial)
        regler_item(p, item["id"], les_champs["Priorité"], t["priorite"])
        regler_item(p, item["id"], les_champs["Domaine"], t["domaine"])
        regler_item(p, item["id"], les_champs["Branche"], t["branche"])

    print(f"\nTerminé. Tableau : {p['url']}")
    print("Les numéros d'issue ont été écrits dans docs/tickets/*.md (à committer avec le ticket CI-00).")
    return 0


def numero_issue(cible: str) -> int:
    if cible.isdigit():
        return int(cible)
    for t in charger_tickets():
        if t.id == cible and t.issue:
            return t.issue
    trouve = issues_existantes().get(cible)
    if not trouve:
        sys.exit(f"Aucune issue pour le ticket {cible}")
    return trouve["number"]


def cmd_statut(args) -> int:
    if args.statut not in ALIAS:
        sys.exit(f"Statut inconnu « {args.statut} ». Choix : {', '.join(ALIAS)}")
    numero = numero_issue(args.cible)
    p = projet()
    if not p:
        sys.exit("Projet « Eterna » introuvable : lance d'abord python3 scripts/kanban.py creer")
    item = next((i for i in items(p) if str(i.get("content", {}).get("url", "")).endswith(f"/issues/{numero}")), None)
    if not item:
        url = f"https://github.com/{depot()}/issues/{numero}"
        item = gh("project", "item-add", str(p["number"]), "--owner", p["owner"], "--url", url, "--format", "json", en_json=True)
    regler_item(p, item["id"], champs(p)["Status"], args.statut)
    print(f"#{numero} → {args.statut}")
    return 0


def cmd_prets(_args) -> int:
    etats = {cle: i["state"] for cle, i in issues_existantes().items()}
    tickets = charger_tickets()
    print(f"{'ID':<6} {'Priorité':<11} {'Branche':<46} Titre")
    for t in tickets:
        if etats.get(t.id, "OPEN") != "OPEN":
            continue
        if all(etats.get(d) == "CLOSED" for d in t.liste("depend_de")):
            print(f"{t.id:<6} {t['priorite']:<11} {t['branche']:<46} {t['titre']}")
    return 0


def cmd_id_depuis_branche(args) -> int:
    m = re.match(rf"^[a-z]+/({MOTIF_ID})-", args.branche)
    if not m:
        return 1
    print(m.group(1))
    return 0


def main() -> int:
    analyseur = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sous = analyseur.add_subparsers(dest="commande", required=True)
    sous.add_parser("verifier").set_defaults(fn=cmd_verifier)
    c = sous.add_parser("creer")
    c.add_argument("--dry-run", action="store_true", help="montrer sans rien créer")
    c.set_defaults(fn=cmd_creer)
    s = sous.add_parser("statut")
    s.add_argument("cible", help="ID du ticket (B2, CI-01…) ou numéro d'issue")
    s.add_argument("statut", help="À faire | En cours | En revue | Fait | Perspective")
    s.set_defaults(fn=cmd_statut)
    sous.add_parser("prets").set_defaults(fn=cmd_prets)
    b = sous.add_parser("id-depuis-branche")
    b.add_argument("branche")
    b.set_defaults(fn=cmd_id_depuis_branche)
    args = analyseur.parse_args()
    return args.fn(args)


if __name__ == "__main__":
    sys.exit(main())
