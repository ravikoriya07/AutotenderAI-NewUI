import { changePage } from "../../shared/changePage";
import { moduleReply, type ChatTurn } from "../../shared/moduleConversation";
import { aiAvailable } from "../../shared/ai";
import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Library,
  ChartNoAxesCombined,
  ArrowLeft,
  ArrowUpRight,
  FileText,
  Sparkles,
  Building2,
  ListFilter,
  Plus,
  Download,
  FileCheck2,
  Globe2,
} from "lucide-react";
import { DraftsWorkspace } from "./DraftsWorkspace";
import { PresentationCanvas } from "./PresentationCanvas";
import { CaseStudyWorkspace } from "./CaseStudyWorkspace";

export function BidStudio({
  onBack,
  project,
}: {
  onBack: () => void;
  project: string;
}) {
  const tools = [
    ["Drafts", FileText],
    ["Presentations", ChartNoAxesCombined],
    ["Case studies", Building2],
  ] as const;
  const [tool, setTool] = useState("Drafts");
  const [chatMode, setChatMode] = useState<"Write" | "Research" | "Ideate">(
    "Write",
  );
  const [presentationChatOpen, setPresentationChatOpen] = useState(false);
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [chatError, setChatError] = useState("");
  const [connected, setConnected] = useState<boolean>();
  const chatTrigger = useRef<HTMLButtonElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const chatLog = useRef<HTMLDivElement>(null);
  const hideChat = () => {
    setPresentationChatOpen(false);
    chatTrigger.current?.focus();
  };
  useEffect(() => {
    if (!presentationChatOpen) return;
    composer.current?.focus();
    void aiAvailable().then(setConnected);
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") hideChat();
    };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [presentationChatOpen]);
  useEffect(() => {
    if (chatLog.current)
      chatLog.current.scrollTop = chatLog.current.scrollHeight;
  }, [turns, presentationChatOpen]);
  const [artifact, setArtifact] = useState(
    "Quality response — Delivery methodology",
  );
  const [prompt, setPrompt] = useState("");
  const [generating, setGenerating] = useState(false);
  const libraryFilters = [
    ["High Scoring", "Won + lost ≥60% quality", Sparkles],
    ["Full Library", "All ingested projects", Library],
    ["Framework", "Framework-marked bids only", FileCheck2],
    ["Custom Selection", "Pick specific projects", ListFilter],
  ] as const;
  const [filterOpen, setFilterOpen] = useState(false);
  const [libraryFilter, setLibraryFilter] = useState("High Scoring");
  const [body, setBody] = useState(
    "Our delivery approach combines rigorous pre-construction planning, transparent governance and a highly experienced local team. We will establish a single source of truth from mobilisation, connecting programme, design, commercial and quality information.\n\nThe Project Director will lead weekly coordination reviews with the client team. Risks, actions and decisions will be recorded against named owners and agreed deadlines, giving Northbridge Council clear visibility throughout delivery.\n\nWe will protect the live civic-centre operation through phased logistics, segregated access routes and daily liaison with building users. This approach has been proven on comparable occupied public buildings and will reduce disruption while maintaining programme certainty.",
  );
  async function runPrompt() {
    const question = prompt.trim();
    if (!question || generating) return;
    setGenerating(true);
    setChatError("");
    setPrompt("");
    try {
      let answer: string;
      if (/^(?:create|open|start) (?:a |the )?presentation\b/i.test(question)) {
        setTool("Presentations");
        answer = "Opened the presentation workspace.";
      } else if (
        /^(?:create|open|start) (?:a |the )?case study\b/i.test(question)
      ) {
        setTool("Case studies");
        answer = "Opened the case study workspace.";
      } else {
        answer = await moduleReply(
          "Bid Writing",
          [project, tool, chatMode, artifact, body].join("\n"),
          question,
          turns,
        );
      }
      setTurns((list) => [...list, { question, answer }]);
    } catch (e) {
      setChatError(e instanceof Error ? e.message : "Could not get a reply.");
      setPrompt(question);
    } finally {
      setGenerating(false);
    }
  }
  return (
    <div
      className={`relative z-10 w-full bg-[#f1f0ee] ${tool === "Presentations" || tool === "Case studies" ? "h-[max(36rem,calc(100dvh-7rem))] overflow-hidden" : "min-h-screen"}`}
    >
      <div
        className={`flex overflow-hidden bg-[#f1f0ee] ${tool === "Presentations" || tool === "Case studies" ? "h-full" : "min-h-screen"}`}
      >
        <section className="flex min-h-0 min-w-0 flex-1 flex-col bg-[#f1f0ee]">
          <header className="flex min-h-20 shrink-0 flex-wrap items-center gap-3 bg-[#f1f0ee] px-4 py-3 sm:px-6">
            <button
              onClick={onBack}
              aria-label="Back to project"
              className="grid size-9 shrink-0 place-items-center rounded-xl border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50"
            >
              <ArrowLeft className="size-4" />
            </button>
            <div className="order-3 flex w-full justify-center sm:order-none sm:ml-2 sm:w-auto">
              <div className="flex gap-1 rounded-full border border-black/[.05] bg-white p-1 shadow-[0_6px_20px_rgba(30,28,25,.06)]">
                {tools.map(([name, Icon]) => (
                  <button
                    aria-label={name}
                    onClick={() => {
                      if (name !== tool)
                        changePage(
                          () => setTool(name),
                          tools.findIndex(([t]) => t === name) <
                            tools.findIndex(([t]) => t === tool)
                            ? "back"
                            : "forward",
                        );
                    }}
                    key={name}
                    className={`relative flex items-center gap-2 rounded-full px-3 py-2 text-[9px] font-semibold transition-colors sm:px-4 ${tool === name ? "text-white" : "text-neutral-500 hover:text-neutral-900"}`}
                  >
                    {tool === name && (
                      <motion.i
                        layoutId="bid-tool-dot"
                        className="absolute inset-0 rounded-full bg-neutral-950 shadow-sm"
                        transition={{
                          type: "spring",
                          stiffness: 440,
                          damping: 34,
                        }}
                      />
                    )}
                    <Icon className="relative z-10 size-3.5" />
                    <span className="relative z-10">{name}</span>
                    {name === "Drafts" && (
                      <span
                        className={`relative z-10 grid size-4 place-items-center rounded-full text-[7px] ${tool === name ? "bg-violet-500 text-white" : "bg-neutral-100 text-neutral-600"}`}
                      >
                        6
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <button
                type="button"
                ref={chatTrigger}
                className="mc-toggle"
                aria-expanded={presentationChatOpen}
                aria-label={
                  presentationChatOpen ? "Hide Bid Copilot" : "Open Bid Copilot"
                }
                onClick={() =>
                  presentationChatOpen
                    ? hideChat()
                    : setPresentationChatOpen(true)
                }
              >
                <Sparkles size={15} /> AI chat
              </button>
              <button
                disabled
                title="Unavailable in this demo"
                className="hidden rounded-xl border border-neutral-200 bg-white px-3 py-2 text-[9px] font-semibold md:block"
              >
                Share
              </button>
              <button
                disabled
                title="Unavailable in this demo"
                className="flex items-center gap-2 rounded-xl bg-neutral-950 px-3 py-2 text-[9px] font-semibold text-white"
              >
                <Download className="size-3" />
                Export
              </button>
            </div>
          </header>
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden xl:flex-row">
            <div className="flex min-w-0 flex-1 flex-col">
              <div
                className={`min-h-0 flex-1 bg-[#f1f0ee] p-3 sm:p-6 ${tool === "Presentations" || tool === "Case studies" ? "overflow-hidden" : "overflow-y-auto"}`}
              >
                {tool === "Presentations" ? (
                  <PresentationCanvas />
                ) : tool === "Case studies" ? (
                  <CaseStudyWorkspace />
                ) : (
                  <DraftsWorkspace
                    artifact={artifact}
                    setArtifact={setArtifact}
                    body={body}
                    setBody={setBody}
                  />
                )}
              </div>
            </div>

            {presentationChatOpen && (
              <aside
                aria-label="Bid Copilot"
                className="max-xl:fixed max-xl:inset-x-2 max-xl:bottom-16 max-xl:z-50 max-xl:max-h-[min(640px,75dvh)] m-3 flex h-[calc(100vh-112px)] w-[calc(100%-24px)] shrink-0 flex-col self-start overflow-hidden rounded-[28px] border border-neutral-200/80 bg-white shadow-[0_12px_35px_rgba(35,32,28,.06)] xl:m-6 xl:ml-0 xl:h-[calc(100vh-128px)] xl:w-[360px]"
              >
                <div className="relative border-b border-neutral-100 bg-white p-5">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <b className="font-display text-sm">Bid Copilot</b>
                      <p className="mb-0 mt-1 text-[10px] text-neutral-400">
                        AI workspace for this tender
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setFilterOpen((v) => !v)}
                        className={`flex items-center gap-1.5 rounded-full border px-2.5 py-2 text-[9px] font-medium transition-colors ${filterOpen ? "border-violet-300 bg-violet-50 text-violet-700" : "border-neutral-200 bg-white text-neutral-500 hover:border-neutral-300"}`}
                      >
                        <ListFilter className="size-3.5" />
                        <span className="max-w-[74px] truncate">
                          {libraryFilter}
                        </span>
                        {libraryFilter === "High Scoring" && (
                          <span className="grid size-5 place-items-center rounded-full bg-violet-100 text-[8px] font-semibold text-violet-700">
                            12
                          </span>
                        )}
                      </button>
                      <button
                        onClick={hideChat}
                        aria-label="Close chat"
                        className="grid size-8 place-items-center rounded-xl bg-neutral-100 text-sm text-neutral-500 hover:bg-neutral-200"
                      >
                        ×
                      </button>
                    </div>
                  </div>
                  <div className="mt-4 grid grid-cols-3 gap-1 rounded-2xl bg-neutral-100 p-1">
                    {(["Write", "Research", "Ideate"] as const).map((mode) => (
                      <button
                        onClick={() => setChatMode(mode)}
                        key={mode}
                        className={`rounded-xl px-2 py-2.5 text-[10px] font-semibold transition-colors ${chatMode === mode ? "bg-white text-neutral-900 shadow-sm" : "text-neutral-500 hover:text-neutral-800"}`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                  {filterOpen && (
                    <div className="absolute left-3 right-3 top-[calc(100%-4px)] z-40 rounded-2xl border border-neutral-200 bg-[#f8f8fa] p-3 shadow-[0_20px_60px_rgba(35,32,28,.2)]">
                      <div className="mb-4 flex items-start justify-between">
                        <div>
                          <b className="text-[13px]">Library filter</b>
                          <p className="mb-0 mt-1 max-w-[260px] text-[9px] leading-4 text-neutral-500">
                            Choose which ingested bid projects are allowed as
                            retrieval context for this assistant.
                          </p>
                        </div>
                        <button
                          onClick={() => setFilterOpen(false)}
                          aria-label="Close library filter"
                          className="grid size-7 place-items-center rounded-lg text-neutral-500 hover:bg-neutral-100"
                        >
                          ×
                        </button>
                      </div>
                      <div className="space-y-2">
                        {libraryFilters.map(([name, note, Icon]) => (
                          <button
                            onClick={() => {
                              setLibraryFilter(name);
                              setFilterOpen(false);
                            }}
                            key={name}
                            className={`flex w-full items-center gap-3 rounded-xl border px-3 py-3 text-left transition-all ${libraryFilter === name ? "border-violet-500 bg-violet-50 text-violet-700" : "border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300"}`}
                          >
                            <Icon className="size-4 shrink-0" />
                            <b className="text-[10px]">{name}</b>
                            <span className="ml-auto text-right text-[8px] font-normal text-neutral-400">
                              {note}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                <div
                  ref={chatLog}
                  role="log"
                  aria-label="Bid conversation"
                  className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-neutral-50/40 p-5"
                >
                  {!turns.length && (
                    <div className="space-y-3 rounded-2xl bg-white p-4 text-sm">
                      <p>
                        Ask about this draft, plan a response, or open a
                        presentation or case study.
                      </p>
                      <button
                        type="button"
                        className="action-secondary"
                        onClick={() => {
                          setTool("Presentations");
                          setArtifact("Why DCK Construction - Presentation");
                        }}
                      >
                        Create presentation
                      </button>
                    </div>
                  )}
                  {turns.map((t, i) => (
                    <div
                      key={i}
                      className="space-y-2 whitespace-pre-wrap break-words text-sm"
                    >
                      <p className="ml-7 rounded-2xl bg-neutral-900 p-3 text-white">
                        {t.question}
                      </p>
                      <p className="rounded-2xl border border-neutral-200 bg-white p-3">
                        {t.answer}
                      </p>
                    </div>
                  ))}
                  {generating && <p role="status">Working…</p>}
                  {connected && turns.length > 0 && tool === "Drafts" && (
                    <button
                      type="button"
                      className="action-secondary"
                      onClick={() =>
                        setBody(
                          (current) =>
                            current + "\n\n" + turns[turns.length - 1].answer,
                        )
                      }
                    >
                      Add reply to draft
                    </button>
                  )}
                  {chatError && <p role="alert">{chatError}</p>}
                </div>
                <div className="border-t border-neutral-100 p-4">
                  <div className="rounded-2xl border border-neutral-200 bg-white p-2 shadow-sm">
                    <textarea
                      ref={composer}
                      maxLength={6000}
                      value={prompt}
                      onChange={(e) => setPrompt(e.target.value)}
                      onKeyDown={(e) => {
                        if (
                          e.key === "Enter" &&
                          !e.shiftKey &&
                          !e.nativeEvent.isComposing
                        ) {
                          e.preventDefault();
                          runPrompt();
                        }
                      }}
                      placeholder="Ask AI to research, draft or create..."
                      className="h-16 w-full resize-none border-0 p-2 text-[11px] outline-none"
                    />
                    <div className="flex items-center justify-between">
                      <div className="flex gap-1">
                        <button
                          disabled
                          title="Unavailable in this demo"
                          className="grid size-8 place-items-center rounded-lg border-0 bg-neutral-100"
                        >
                          <Plus className="size-3" />
                        </button>
                        <button
                          disabled
                          title="Unavailable in this demo"
                          className="flex items-center gap-1.5 rounded-lg border-0 bg-neutral-100 px-2.5 text-[9px] font-semibold text-neutral-600"
                        >
                          <Globe2 className="size-3.5" />
                          Web
                        </button>
                      </div>
                      <button
                        aria-label="Send prompt"
                        onClick={runPrompt}
                        disabled={generating || !prompt.trim()}
                        className="grid size-8 place-items-center rounded-lg border-0 bg-neutral-950 text-white disabled:opacity-50"
                      >
                        <ArrowUpRight className="size-4" />
                      </button>
                    </div>
                  </div>
                  <p className="mb-0 mt-2 text-center text-[8px] text-neutral-400">
                    {connected === false
                      ? "Local search · OpenAI is not connected"
                      : "Uses the current bid workspace and draft."}
                  </p>
                </div>
              </aside>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
