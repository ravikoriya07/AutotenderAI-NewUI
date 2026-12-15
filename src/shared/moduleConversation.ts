import { aiAvailable, askAI } from "./ai";

export type ChatTurn = { question: string; answer: string };

export function visibleModuleText(name: string) {
  const root = document.querySelector("main.page-surface");
  if (!root) return "";
  const privatePage = name === "Account" || name === "Settings";
  const selector = privatePage
    ? "h1,h2,h3,h4"
    : "h1,h2,h3,h4,p,dt,dd,tr,li,summary,button";
  const lines = new Set<string>();
  for (const node of root.querySelectorAll<HTMLElement>(selector)) {
    if (
      !node.getClientRects().length ||
      node.closest(".tender-assistant,[role=dialog],[aria-hidden=true]")
    )
      continue;
    const text = node.innerText.trim().replace(/\s+/g, " ");
    if (text) lines.add(text.slice(0, 700));
    if (lines.size === 150) break;
  }
  return [...lines].join("\n");
}

export async function moduleReply(
  module: string,
  context: string,
  question: string,
  history: ChatTurn[],
) {
  if (await aiAvailable()) {
    const reply = await askAI<{ answer: string }>(
      "assistant",
      JSON.stringify({
        mode: "Read-only module chat. Reply in the user's language. Use current view and prior messages for context. Provide requested text as a draft in the answer. Do not claim to have changed anything.",
        module,
        currentView: context.slice(0, 28000),
        history: history.slice(-6).map((t) => ({
          question: t.question.slice(0, 2000),
          answer: t.answer.slice(0, 3000),
        })),
        question,
      }),
    );
    if (!reply.answer?.trim())
      throw Error("No answer was returned. Please try again.");
    return reply.answer;
  }
  const lines = context
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
  if (
    /^(summarise this view|summarize this view|what is on this screen)\??$/i.test(
      question,
    )
  ) {
    return (
      lines.slice(0, 14).join("\n") ||
      "There is no information in this view yet."
    );
  }
  const terms = question.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || [];
  const stop = new Set([
    "the",
    "and",
    "what",
    "which",
    "are",
    "can",
    "how",
    "this",
    "from",
    "please",
    "show",
    "для",
    "что",
    "как",
    "это",
  ]);
  const keywords = [...new Set(terms.filter((t) => !stop.has(t)))];
  const matches = lines
    .map((line) => ({
      line,
      score: keywords.filter((t) => line.toLowerCase().includes(t)).length,
    }))
    .filter((r) => r.score)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);
  return matches.length
    ? "Matches in this view\n\n" + matches.map((m) => m.line).join("\n")
    : "No matching text in this view. Try a name or term shown on screen. Free-form AI replies require OpenAI to be connected.";
}
