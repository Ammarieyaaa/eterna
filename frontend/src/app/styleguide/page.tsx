import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Vitrine } from "./Vitrine";

export const metadata: Metadata = { title: "Styleguide", robots: { index: false } };

/** Relecture des composants : disponible en développement seulement. */
export default function Styleguide() {
  if (process.env.NODE_ENV === "production") notFound();
  return <Vitrine />;
}
