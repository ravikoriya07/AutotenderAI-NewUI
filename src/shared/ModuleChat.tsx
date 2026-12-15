import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowUp, MessageCircle, X } from "lucide-react";
import { aiAvailable } from "./ai";
import {
  moduleReply,
  visibleModuleText,
  type ChatTurn,
} from "./moduleConversation";
import { useRoleAccess } from "../features/settings/roleAccess";
import "./ModuleChat.css";

type Props = {
  name: string;
  project?: string;
  details?: () => string;
  subtitle?: string;
  onOpen?: () => void;
  reply?: (question: string, history: ChatTurn[]) => Promise<string>;
  actions?: (
    send: (question: string) => void,
    busy: boolean,
  ) => React.ReactNode;
};
export function ModuleChat(props: Props) {
  const { role } = useRoleAccess();
  return (
    <Chat key={JSON.stringify([role, props.project, props.name])} {...props} />
  );
}

function Chat({
  name,
  project,
  details,
  subtitle,
  onOpen,
  reply,
  actions,
}: Props) {
  const [host, setHost] = useState<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);
  const [available, setAvailable] = useState<boolean>();
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const id = useId();
  useLayoutEffect(
    () => setHost(document.getElementById("module-chat-launcher")),
    [],
  );
  useEffect(() => {
    if (!open) return;
    input.current?.focus({ preventScroll: true });
    void aiAvailable().then(setAvailable);
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [open]);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [open, pending, turns, error]);
  function close() {
    setOpen(false);
    button.current?.focus({ preventScroll: true });
  }
  async function send(raw: string) {
    const question = raw.trim();
    if (!question || pending) return;
    setPending(question);
    setError("");
    setDraft("");
    try {
      const answer = reply
        ? await reply(question, turns)
        : await moduleReply(
            name,
            [project, details?.(), visibleModuleText(name)]
              .filter(Boolean)
              .join("\n"),
            question,
            turns,
          );
      setTurns((previous) => [...previous, { question, answer }]);
    } catch (e) {
      setDraft(question);
      setError(e instanceof Error ? e.message : "Could not get a reply.");
    } finally {
      setPending("");
    }
  }
  if (!host) return null;
  return createPortal(
    <>
      <button
        ref={button}
        type="button"
        className="mc-toggle"
        aria-controls={id}
        aria-expanded={open}
        aria-label={open ? "Hide module chat" : "Open module chat"}
        onClick={() => {
          if (open) close();
          else {
            onOpen?.();
            setOpen(true);
          }
        }}
      >
        <MessageCircle size={16} /> AI chat
      </button>
      {open && (
        <aside id={id} className="mc-panel" aria-label={name + " chat"}>
          <header>
            <div>
              <strong>{name} Copilot</strong>
              <small>{subtitle || project || "AutoTender"}</small>
            </div>
            <button type="button" onClick={close} aria-label="Hide chat">
              <X size={18} />
            </button>
          </header>
          <div
            ref={log}
            className="mc-thread"
            role="log"
            aria-label="Conversation"
          >
            {!turns.length && !pending && (
              <div className="mc-welcome">
                <MessageCircle size={22} />
                <strong>Ask about {name}</strong>
                {!actions && (
                  <button
                    type="button"
                    onClick={() => void send("Summarise this view")}
                  >
                    Summarise this view
                  </button>
                )}
              </div>
            )}
            {actions && (
              <div className="mc-welcome">{actions(send, !!pending)}</div>
            )}
            {turns.map((t, i) => (
              <div className="mc-pair" key={i}>
                <p className="mc-question">{t.question}</p>
                <p className="mc-answer">{t.answer}</p>
              </div>
            ))}
            {pending && (
              <div className="mc-pair">
                <p className="mc-question">{pending}</p>
                <p>Working…</p>
              </div>
            )}
            {error && <p role="alert">{error}</p>}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send(draft);
            }}
          >
            <div className="mc-compose">
              <textarea
                ref={input}
                aria-label="Message to module chat"
                placeholder="Ask about this module…"
                maxLength={6000}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (
                    e.key === "Enter" &&
                    !e.shiftKey &&
                    !e.nativeEvent.isComposing
                  ) {
                    e.preventDefault();
                    void send(draft);
                  }
                }}
              />
              <button
                type="submit"
                disabled={!draft.trim() || !!pending}
                aria-label="Send message"
              >
                <ArrowUp size={18} />
              </button>
            </div>
            <small>
              {available === false
                ? "Local search · OpenAI is not connected"
                : available
                  ? "OpenAI · Uses text from this module"
                  : "Checking connection…"}
            </small>
          </form>
        </aside>
      )}
    </>,
    host,
  );
}
