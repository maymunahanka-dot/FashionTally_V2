import { useCallback, useEffect, useRef, useState } from "react";
import { tl } from "../../i18n";
import "./AiAssistant.css";

/**
 * FashionTally AI assistant (version 1, read-only).
 *  - Floating button, draggable (position saved), tap opens the chat.
 *  - Desktop: panel like the support-ticket panel, no blurred background.
 *  - Phone (≤768px): the chat takes the whole screen.
 * Backend: /api/ai/chat (GET current chat, POST message), /api/ai/chat/new.
 */

const BASE = import.meta.env.VITE_BACKEND_URL;
const FAB_SIZE = 52;
const FAB_POS_KEY = "ft_ai_fab_pos";

const authHeaders = () => ({ Authorization: `Bearer ${localStorage.getItem("authToken")}` });

async function api(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: { ...authHeaders(), ...(options.body ? { "Content-Type": "application/json" } : {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) {
    const err = new Error(data.error || "Request failed");
    err.code = data.code;
    err.usage = data.usage;
    throw err;
  }
  return data.data;
}

const SUGGESTIONS = [
  { icon: "₦", title: "Who owes me money?", sub: "Unpaid invoices and balances" },
  { icon: "📅", title: "Which orders are due this week?", sub: "Upcoming deliveries" },
  { icon: "🧵", title: "Any items low in stock?", sub: "Fabric and materials to restock" },
  { icon: "💡", title: "How do I add a client?", sub: "Step-by-step help" },
];

/** Inline **bold** */
function Inline({ text }) {
  return String(text)
    .split(/(\*\*[^*]+\*\*)/g)
    .map((p, i) => (p.startsWith("**") && p.endsWith("**") && p.length > 4 ? <strong key={i}>{p.slice(2, -2)}</strong> : p));
}

const isTableLine = (l) => /^\s*\|.*\|\s*$/.test(l);
const isTableDivider = (l) => /^\s*\|?(\s*:?-{2,}:?\s*\|)+\s*(:?-{2,}:?\s*)?\|?\s*$/.test(l);
const tableCells = (l) => l.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
const isNumberCell = (c) => /^[-+]?[₦$£€]?\s?[\d,]+(\.\d+)?%?$/.test(c);

/** Small markdown: paragraphs, "- " lists, "1. " lists, "### " headings, | tables |, **bold** */
function RichText({ text }) {
  const blocks = [];
  let list = null;
  let table = null;
  const flush = () => {
    if (list) blocks.push(list);
    if (table) blocks.push(table);
    list = null;
    table = null;
  };
  const lines = String(text || "").replace(/\r/g, "").split("\n");
  lines.forEach((raw, idx) => {
      const line = raw.trimEnd();

      // Table rows "| a | b |" — the "|---|" line is skipped, blank lines between rows are ignored
      if (isTableLine(line)) {
        if (list) {
          blocks.push(list);
          list = null;
        }
        if (isTableDivider(line)) return;
        if (!table) table = { kind: "table", head: tableCells(line), rows: [] };
        else table.rows.push(tableCells(line));
        return;
      }
      if (table && !line.trim()) {
        const next = lines.slice(idx + 1).find((l) => l.trim());
        if (next && isTableLine(next)) return;
      }

      const bullet = line.match(/^\s*[-*•]\s+(.*)$/);
      const numbered = line.match(/^\s*(\d+)[.)]\s+(.*)$/);
      const heading = line.match(/^\s*#{1,4}\s+(.*)$/);
      if (bullet || numbered) {
        const kind = bullet ? "ul" : "ol";
        if (!list || list.kind !== kind) {
          flush();
          list = { kind, items: [], start: numbered ? Number(numbered[1]) : 1 };
        }
        list.items.push(bullet ? bullet[1] : numbered[2]);
        return;
      }
      flush();
      if (!line.trim()) return;
      blocks.push(heading ? { kind: "h", text: heading[1] } : { kind: "p", text: line });
  });
  flush();

  return blocks.map((b, i) => {
    if (b.kind === "table") {
      return (
        <div key={i} className="aiw-table-wrap">
          <table className="aiw-table">
            <thead>
              <tr>
                {b.head.map((h, j) => (
                  <th key={j}><Inline text={h} /></th>
                ))}
              </tr>
            </thead>
            <tbody>
              {b.rows.map((r, j) => (
                <tr key={j}>
                  {b.head.map((_, k) => (
                    <td key={k} className={isNumberCell(r[k] || "") ? "is-num" : undefined}>
                      <Inline text={r[k] || ""} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    if (b.kind === "ul" || b.kind === "ol") {
      const Tag = b.kind;
      return (
        <Tag key={i} start={b.kind === "ol" ? b.start : undefined}>
          {b.items.map((it, j) => (
            <li key={j}><Inline text={it} /></li>
          ))}
        </Tag>
      );
    }
    if (b.kind === "h") return <h4 key={i}><Inline text={b.text} /></h4>;
    return <p key={i}><Inline text={b.text} /></p>;
  });
}

const IconChat = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 3l1.9 4.6L18.5 9l-4.6 1.9L12 15.5l-1.9-4.6L5.5 9l4.6-1.4z" />
    <path d="M19 14l.9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9z" />
  </svg>
);
const IconClose = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
    <path d="M18 6 6 18M6 6l12 12" />
  </svg>
);
const IconNew = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
  </svg>
);
const IconSend = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 19V5" /><path d="m5 12 7-7 7 7" />
  </svg>
);

export default function AiAssistant() {
  const [isOpen, setIsOpen] = useState(false);
  const [chatId, setChatId] = useState(null);
  const [messages, setMessages] = useState([]); // { role, content, note? }
  const [usage, setUsage] = useState(null);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [unavailable, setUnavailable] = useState(false);
  const listRef = useRef(null);
  const inputRef = useRef(null);

  // ── Draggable floating button ──
  const [fabPos, setFabPos] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(FAB_POS_KEY) || "null");
      return saved && Number.isFinite(saved.x) && Number.isFinite(saved.y) ? saved : null;
    } catch {
      return null;
    }
  });
  const drag = useRef(null);
  const suppressClick = useRef(false);
  const clampPos = (x, y) => ({
    x: Math.min(Math.max(8, x), window.innerWidth - FAB_SIZE - 8),
    y: Math.min(Math.max(8, y), window.innerHeight - FAB_SIZE - 8),
  });
  useEffect(() => {
    const onResize = () => setFabPos((p) => (p ? clampPos(p.x, p.y) : p));
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  const onPointerDown = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    drag.current = { dx: e.clientX - r.left, dy: e.clientY - r.top, startX: e.clientX, startY: e.clientY, moved: false };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < 6) return;
    d.moved = true;
    setFabPos(clampPos(e.clientX - d.dx, e.clientY - d.dy));
  };
  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (d?.moved) {
      setFabPos((p) => {
        try {
          if (p) localStorage.setItem(FAB_POS_KEY, JSON.stringify(p));
        } catch {
          /* ignore */
        }
        return p;
      });
      suppressClick.current = true; // a drag is not a tap
      setTimeout(() => (suppressClick.current = false), 0);
    }
  };

  // ── Chat ──
  const loadChat = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await api("/api/ai/chat");
      setChatId(data.chatId);
      setMessages((data.messages || []).map((m) => ({ role: m.role, content: m.content })));
      setUsage(data.usage);
      setUnavailable(data.enabled === false);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const open = () => {
    if (suppressClick.current) return;
    setIsOpen((v) => {
      if (!v) loadChat();
      return !v;
    });
  };
  const close = () => setIsOpen(false);

  // Scroll to the newest message
  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages, sending, isOpen]);

  // Focus the box when opened; Esc closes
  useEffect(() => {
    if (!isOpen) return;
    setTimeout(() => inputRef.current?.focus(), 50);
    const onKey = (e) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen]);

  const send = async (textArg) => {
    const text = String(textArg ?? input).trim();
    if (!text || sending) return;
    setInput("");
    setError("");
    setMessages((m) => [...m, { role: "user", content: text }]);
    setSending(true);
    try {
      const data = await api("/api/ai/chat", { method: "POST", body: JSON.stringify({ message: text, chatId }) });
      setChatId(data.chatId);
      setUsage(data.usage);
      setMessages((m) => {
        const next = [...m];
        if (data.newChat) {
          // the old chat got long: keep only the new question, show what is remembered
          const q = next.pop();
          next.length = 0;
          next.push({ role: "note", content: data.carriedOver ? `${tl("New chat started. I remember:")} ${data.carriedOver}` : tl("New chat started.") });
          next.push(q);
        }
        next.push({ role: "assistant", content: data.reply });
        return next;
      });
    } catch (e) {
      if (e.usage) setUsage(e.usage);
      if (e.code === "AI_NOT_SET_UP") setUnavailable(true);
      setError(tl(e.message));
      setMessages((m) => m.slice(0, -1)); // take the unanswered question back…
      setInput(text); // …and put it back in the box
    } finally {
      setSending(false);
    }
  };

  const newChat = async () => {
    if (sending) return;
    try {
      await api("/api/ai/chat/new", { method: "POST", body: "{}" });
      setChatId(null);
      setMessages([]);
      setError("");
      inputRef.current?.focus();
    } catch (e) {
      setError(e.message);
    }
  };

  const onKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  const limitReached = usage && usage.remaining <= 0;

  return (
    <>
      <button
        className={`aiw-fab${fabPos ? " is-placed" : ""}${isOpen ? " is-open" : ""}`}
        onClick={open}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        style={fabPos ? { left: fabPos.x, top: fabPos.y } : undefined}
        aria-label={tl("AI assistant")}
        title={tl("AI assistant")}
      >
        {isOpen ? <IconClose /> : <IconChat />}
      </button>

      {isOpen && (
        <div className="aiw-panel" role="dialog" aria-label={tl("AI assistant")}>
          <div className="aiw-header">
            <div className="aiw-header-left">
              <span className="aiw-logo"><IconChat /></span>
              <div className="aiw-title-wrap">
                <h2 className="aiw-title">{tl("FashionTally AI")}</h2>
                {usage && (
                  <span className="aiw-usage" title={tl("Messages left today")}>
                    {usage.remaining}/{usage.limit} {tl("left today")}
                  </span>
                )}
              </div>
            </div>
            <div className="aiw-header-actions">
              <button className="aiw-icon-btn" onClick={newChat} title={tl("New chat")} aria-label={tl("New chat")} disabled={sending}>
                <IconNew />
              </button>
              <button className="aiw-icon-btn" onClick={close} title={tl("Close")} aria-label={tl("Close")}>
                <IconClose />
              </button>
            </div>
          </div>

          <div className="aiw-body" ref={listRef}>
            {loading && <p className="aiw-empty">{tl("Loading…")}</p>}

            {!loading && messages.length === 0 && (
              <div className="aiw-welcome">
                <span className="aiw-welcome-logo"><IconChat /></span>
                <p className="aiw-welcome-title">{tl("How can I help today?")}</p>
                <p className="aiw-welcome-text">
                  {tl("Ask about your clients, orders, invoices, appointments, stock or money — or how to use FashionTally.")}
                </p>
                <div className="aiw-suggestions">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s.title}
                      className="aiw-card"
                      onClick={() => send(tl(s.title))}
                      disabled={sending || unavailable || limitReached}
                    >
                      <span className="aiw-card-icon">{s.icon}</span>
                      <span className="aiw-card-title">{tl(s.title)}</span>
                      <span className="aiw-card-sub">{tl(s.sub)}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m, i) =>
              m.role === "note" ? (
                <p key={i} className="aiw-note">{m.content}</p>
              ) : (
                <div key={i} className={`aiw-msg ${m.role === "user" ? "is-user" : "is-ai"}`}>
                  {m.role !== "user" && <span className="aiw-msg-avatar"><IconChat /></span>}
                  <div className="aiw-msg-text">
                    {m.role === "user" ? m.content : <RichText text={m.content} />}
                  </div>
                </div>
              )
            )}

            {sending && (
              <div className="aiw-msg is-ai">
                <span className="aiw-msg-avatar is-thinking"><IconChat /></span>
                <div className="aiw-msg-text aiw-typing"><span /><span /><span /></div>
              </div>
            )}
          </div>

          {(error || unavailable || limitReached) && (
            <div className="aiw-banner">
              {unavailable
                ? tl("The assistant is not available right now.")
                : limitReached && !error
                ? tl("You've reached today's assistant limit. It resets tomorrow.")
                : error}
            </div>
          )}

          <div className="aiw-composer-wrap">
          <div className="aiw-composer">
            <textarea
              ref={inputRef}
              className="aiw-input"
              rows={1}
              maxLength={1000}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder={tl("Message FashionTally AI…")}
              disabled={unavailable}
            />
            <button
              className="aiw-send"
              onClick={() => send()}
              disabled={!input.trim() || sending || unavailable || limitReached}
              aria-label={tl("Send")}
            >
              <IconSend />
            </button>
          </div>
          </div>
          <p className="aiw-disclaimer">{tl("AI can make mistakes. Check important numbers.")}</p>
        </div>
      )}
    </>
  );
}
