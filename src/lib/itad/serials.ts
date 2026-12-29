/** Serials scanned or pasted as a list: one per line, or separated by commas, semicolons or tabs. */
export const parseSerials = (text: string) => text.split(/[\r\n,;\t]+/).map((s) => s.trim()).filter(Boolean);

/** Values that appear more than once, ignoring case and blanks (usually a double scan). */
export function repeated(values: (string | null | undefined)[]) {
  const seen = new Set<string>(), dup = new Set<string>();
  values.forEach((v) => {
    const k = (v ?? "").trim().toUpperCase();
    if (!k) return;
    if (seen.has(k)) dup.add(k);
    seen.add(k);
  });
  return [...dup];
}
