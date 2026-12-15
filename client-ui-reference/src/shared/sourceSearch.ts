export type SourceExcerpt = { file: string; location: string; text: string };
export function relevantExcerpts(
  documents: Record<string, string>,
  question: string,
  limit = 8,
): SourceExcerpt[] {
  const ignore = new Set([
    "what",
    "which",
    "where",
    "when",
    "with",
    "this",
    "that",
    "from",
    "have",
    "does",
    "tender",
    "project",
    "please",
    "give",
    "show",
    "about",
    "information",
    "document",
    "documents",
    "tell",
    "find",
    "there",
    "some",
    "need",
    "the",
    "and",
    "for",
    "are",
    "can",
    "you",
    "our",
  ]);
  const terms = [
    ...new Set(question.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? []),
  ].filter((t) => !ignore.has(t));
  if (!terms.length) return [];
  const ranked: { score: number; entry: SourceExcerpt }[] = [];
  for (const [file, text] of Object.entries(documents)) {
    if (!text) continue;
    for (const [index, section] of text.split("\f").entries()) {
      const low = section.toLowerCase(),
        filename = file.toLowerCase().split("/").pop() || "";
      let score = 0,
        at = -1;
      for (const term of terms) {
        const found = low.indexOf(term);
        if (found >= 0) {
          score += 3;
          if (at < 0) at = found;
        }
        if (filename.includes(term)) score += 2;
      }
      if (!score) continue;
      const start = Math.max(0, at - 320);
      ranked.push({
        score,
        entry: {
          file,
          location: /\.pdf$/i.test(file)
            ? "p. " + (index + 1)
            : section.trimStart().match(/^Sheet: ([^\n]+)/)?.[1] || "",
          text: section.slice(start, start + 1600).trim(),
        },
      });
    }
  }
  return ranked
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((r) => r.entry);
}
