import { useCallback, useEffect, useRef, useState } from "react";
import i18n, { tl } from "../../i18n";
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
const IconMic = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0" /><path d="M12 18v3" />
  </svg>
);
const IconStop = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="5" width="14" height="14" rx="3" /></svg>
);

// Record endpoints the AI's draft changes may use (create / edit only; never delete)
const ACTION_PATH = /^\/api\/(client|order|appointment|inventory|measurement|invoice)\/(create|edit\/[^/]+)$/;

const IconPlus = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
);
const IconPencil = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
  </svg>
);
const IconCheck = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
);
const IconAlert = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M12 7.5v5.5M12 16.5v.01" /></svg>
);

const STATUS_BADGE = {
  pending: "Needs your OK",
  done: "Saved",
  failed: "Not saved",
  cancelled: "Cancelled",
};

/** "old → new" values are shown with the old one crossed out and the new one highlighted */
function LineValue({ value }) {
  const parts = String(value).split(" → ");
  if (parts.length !== 2) return <>{value}</>;
  return (
    <>
      <span className="aiw-action-old">{parts[0]}</span>
      <span className="aiw-action-arrow" aria-hidden="true">→</span>
      <span className="aiw-action-new">{parts[1]}</span>
    </>
  );
}

/** A change the AI prepared: the person checks it and taps Confirm (or Cancel). */
function ActionCard({ action, busy, onConfirm, onCancel }) {
  const { status = "pending", title, lines = [], error, kind = "" } = action;
  const isEdit = kind.startsWith("edit") || kind === "save_measurements";
  return (
    <div className={`aiw-action is-${status}${busy ? " is-busy" : ""}`}>
      <div className="aiw-action-head">
        <span className={`aiw-action-icon${isEdit ? " is-edit" : ""}`}>{isEdit ? <IconPencil /> : <IconPlus />}</span>
        <div className="aiw-action-heading">
          <span className="aiw-action-kicker">{isEdit ? tl("Change to save") : tl("New record")}</span>
          <span className="aiw-action-title">{title}</span>
        </div>
        <span className={`aiw-action-badge is-${status}`}>{tl(STATUS_BADGE[status] || status)}</span>
      </div>

      {lines.length > 0 && (
        <dl className="aiw-action-lines">
          {lines.map(([k, v], i) => (
            <div key={i} className="aiw-action-line">
              <dt>{k}</dt>
              <dd><LineValue value={v} /></dd>
            </div>
          ))}
        </dl>
      )}

      {status === "done" && (
        <div className="aiw-action-result is-done">
          <span className="aiw-action-result-icon"><IconCheck /></span>
          {tl("Saved to your FashionTally.")}
        </div>
      )}
      {status === "cancelled" && <div className="aiw-action-result">{tl("Cancelled — nothing was saved.")}</div>}
      {status === "failed" && (
        <div className="aiw-action-result is-failed">
          <span className="aiw-action-result-icon"><IconAlert /></span>
          <span>{error || tl("Could not save")}</span>
        </div>
      )}

      {(status === "pending" || status === "failed") && (
        <>
          <div className="aiw-action-btns">
            <button type="button" className="aiw-action-cancel" onClick={onCancel} disabled={busy}>
              {tl("Cancel")}
            </button>
            <button type="button" className="aiw-action-confirm" onClick={onConfirm} disabled={busy}>
              {busy ? <span className="aiw-spinner" aria-hidden="true" /> : <IconCheck />}
              {busy ? tl("Saving…") : status === "failed" ? tl("Try again") : tl("Confirm")}
            </button>
          </div>
          {status === "pending" && <p className="aiw-action-hint">{tl("Nothing is saved until you tap Confirm.")}</p>}
        </>
      )}
    </div>
  );
}

// Voice notes: the browser turns speech into text (free, no extra AI tokens).
// Chrome, Edge and Safari support it; where it is missing the mic button is hidden.
const SpeechRecognition = typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null;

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
      setMessages((data.messages || []).map((m) => ({ role: m.role, content: m.content, actions: m.actions || [] })));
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
    recRef.current?.abort(); // sending ends a voice note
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
        next.push({ role: "assistant", content: data.reply, actions: data.actions || [] });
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

  // ── Voice note: speech → text in the box (the person checks it, then sends) ──
  const [listening, setListening] = useState(false);
  const recRef = useRef(null);

  const stopVoice = () => recRef.current?.stop();

  const startVoice = () => {
    if (!SpeechRecognition || listening) return;
    setError("");
    const rec = new SpeechRecognition();
    rec.lang = i18n.language === "fr" ? "fr-FR" : "en-NG";
    rec.continuous = true;
    rec.interimResults = true;
    const before = input.trim() ? `${input.trim()} ` : "";
    rec.onresult = (e) => {
      let said = "";
      for (let i = 0; i < e.results.length; i++) said += e.results[i][0].transcript;
      setInput((before + said).slice(0, 1000));
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        setError(tl("Allow the microphone in your browser to use voice notes."));
      } else if (e.error !== "no-speech" && e.error !== "aborted") {
        setError(tl("Voice note did not work. Please try again or type your question."));
      }
    };
    rec.onend = () => {
      setListening(false);
      recRef.current = null;
      inputRef.current?.focus();
    };
    recRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      recRef.current = null;
    }
  };

  // Stop listening when the panel closes or the component goes away
  useEffect(() => {
    if (!isOpen) recRef.current?.abort();
  }, [isOpen]);
  useEffect(() => () => recRef.current?.abort(), []);

  const onKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  const limitReached = usage && usage.remaining <= 0;

  // ── Draft changes from the AI: nothing is saved until the person taps Confirm ──
  const [busyAction, setBusyAction] = useState(null);

  const setActionState = (id, patch) =>
    setMessages((list) =>
      list.map((m) => (m.actions?.some((a) => a.id === id) ? { ...m, actions: m.actions.map((a) => (a.id === id ? { ...a, ...patch } : a)) } : m))
    );

  const reportAction = (id, status, err) =>
    api("/api/ai/chat/action", { method: "POST", body: JSON.stringify({ chatId, actionId: id, status, error: err }) }).catch(() => {});

  const confirmAction = async (a) => {
    if (busyAction || a.status === "done") return;
    // Only create (POST) / edit (PUT) on the normal record endpoints — never delete
    const ok = (a.requests || []).length > 0 && a.requests.every((r) => (r.method === "POST" || r.method === "PUT") && ACTION_PATH.test(r.path));
    if (!ok) {
      setActionState(a.id, { status: "failed", error: tl("This change is not allowed.") });
      return;
    }
    setBusyAction(a.id);
    try {
      for (const r of a.requests) {
        const res = await fetch(`${BASE}${r.path}`, {
          method: r.method,
          headers: { ...authHeaders(), "Content-Type": "application/json" },
          body: JSON.stringify(r.body),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data.success === false) throw new Error(data.error || data.message || tl("Could not save"));
      }
      setActionState(a.id, { status: "done", error: undefined });
      reportAction(a.id, "done");
      window.dispatchEvent(new CustomEvent("ft:data-changed", { detail: { kind: a.kind } }));
    } catch (e) {
      setActionState(a.id, { status: "failed", error: e.message });
      reportAction(a.id, "failed", e.message);
    } finally {
      setBusyAction(null);
    }
  };

  const cancelAction = (a) => {
    if (busyAction || a.status === "done") return;
    setActionState(a.id, { status: "cancelled" });
    reportAction(a.id, "cancelled");
  };

  // Testing only: the backend shows this (usage.canReset) only when AI_ALLOW_USAGE_RESET=true
  const resetUsage = async () => {
    try {
      setUsage(await api("/api/ai/usage/reset", { method: "POST", body: "{}" }));
      setError("");
      inputRef.current?.focus();
    } catch (e) {
      setError(e.message);
    }
  };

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
              <span className="aiw-logo"><IconChat /><span className="aiw-online" aria-hidden="true" /></span>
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
                    {m.role === "assistant" &&
                      (m.actions || []).map((a) => (
                        <ActionCard
                          key={a.id}
                          action={a}
                          busy={busyAction === a.id}
                          onConfirm={() => confirmAction(a)}
                          onCancel={() => cancelAction(a)}
                        />
                      ))}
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
              {limitReached && usage?.canReset && (
                <button type="button" className="aiw-reset" onClick={resetUsage}>
                  {tl("Reset (testing)")}
                </button>
              )}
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
              placeholder={listening ? tl("Listening… speak now") : tl("Message FashionTally AI…")}
              disabled={unavailable}
            />
            {SpeechRecognition && (
              <button
                type="button"
                className={`aiw-mic${listening ? " is-listening" : ""}`}
                onClick={listening ? stopVoice : startVoice}
                disabled={sending || unavailable || limitReached}
                aria-label={listening ? tl("Stop voice note") : tl("Voice note")}
                title={listening ? tl("Stop voice note") : tl("Voice note")}
              >
                {listening ? <IconStop /> : <IconMic />}
              </button>
            )}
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
