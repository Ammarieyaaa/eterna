"use client";

import { api } from "@/lib/api";

/** Ferme la session côté API, puis revient à l'accueil (rechargement complet pour vider l'état). */
export async function seDeconnecter() {
  try {
    await api.creer("/comptes/deconnexion");
  } finally {
    window.location.assign("/");
  }
}
