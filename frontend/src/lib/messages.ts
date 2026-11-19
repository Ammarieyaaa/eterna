/**
 * Messages d'étape du worker, du type « Transcription : échec (Cannot find … local disk …) ».
 * On montre la phrase lisible ; le détail technique (souvent en anglais) reste disponible à part,
 * pour l'équipe, sans être imposé à l'archiveur.
 */
export function separerMessage(message: string): { resume: string; detail: string | null } {
  // « Phrase lisible (détail technique) », avec ou sans point final après la parenthèse.
  const m = /^(.*?) \((.*)\)\.?$/s.exec(message.trim());
  if (!m) return { resume: message, detail: null };
  return { resume: m[1]!.trim(), detail: m[2]!.trim() };
}
