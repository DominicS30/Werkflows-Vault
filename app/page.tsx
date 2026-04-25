"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { UserButton, useUser } from "@clerk/nextjs";

type Message = {
  role: "user" | "assistant";
  content: string;
};

type Chat = {
  id: string;
  title: string;
  messages: Message[];
  createdAt: number;
};

function activeKeyFor(userId: string) {
  return `werkflows.activeChat.v1.${userId}`;
}

async function saveChatRemote(chat: Chat) {
  try {
    await fetch(`/api/chats/${encodeURIComponent(chat.id)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: chat.title,
        messages: chat.messages,
        createdAt: chat.createdAt,
      }),
    });
  } catch (err) {
    console.error("Failed to save chat:", err);
  }
}

const SUGGESTIONS = [
  {
    title: "What is Werkflows?",
    subtitle: "Get a quick overview of the business.",
  },
  {
    title: "Explain our pricing philosophy",
    subtitle: "How we think about what we charge.",
  },
  {
    title: "Who is our ideal client?",
    subtitle: "The profile we build services for.",
  },
  {
    title: "Walk me through the discovery call SOP",
    subtitle: "How the first sales conversation runs.",
  },
];

function uid() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `c_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function extractSources(content: string): string[] {
  const match = content.match(/Sources:\s*(.+?)\s*$/im);
  if (!match) return [];
  return match[1]
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

function contentWithoutSources(content: string): string {
  return content.replace(/\n?Sources:\s*.+?\s*$/im, "").trim();
}

function makeTitle(firstMessage: string): string {
  const t = firstMessage.replace(/\s+/g, " ").trim();
  if (t.length <= 48) return t;
  return t.slice(0, 48).trimEnd() + "…";
}

function formatWhen(ts: number): string {
  const d = new Date(ts);
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (sameDay) {
    return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

export default function Page() {
  const { user, isLoaded: userLoaded } = useUser();
  const userId = user?.id ?? null;
  const [chats, setChats] = useState<Chat[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!userLoaded || !userId) return;
    let cancelled = false;
    setHydrated(false);
    setChats([]);
    (async () => {
      try {
        const res = await fetch("/api/chats");
        if (!res.ok) throw new Error(`Failed to load chats (${res.status})`);
        const data = (await res.json()) as { chats: Chat[] };
        if (cancelled) return;
        setChats(Array.isArray(data.chats) ? data.chats : []);
      } catch (err) {
        console.error(err);
      } finally {
        if (!cancelled) {
          try {
            const active = localStorage.getItem(activeKeyFor(userId));
            if (active) setActiveId(active);
          } catch {
            // ignore
          }
          setHydrated(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userLoaded, userId]);

  useEffect(() => {
    if (!hydrated || !userId) return;
    try {
      if (activeId) localStorage.setItem(activeKeyFor(userId), activeId);
      else localStorage.removeItem(activeKeyFor(userId));
    } catch {
      // ignore
    }
  }, [activeId, hydrated, userId]);

  const activeChat = useMemo(
    () => chats.find((c) => c.id === activeId) ?? null,
    [chats, activeId]
  );

  const sortedChats = useMemo(
    () => [...chats].sort((a, b) => b.createdAt - a.createdAt),
    [chats]
  );

  useEffect(() => {
    scrollerRef.current?.scrollTo({
      top: scrollerRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [activeChat?.messages]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 200) + "px";
  }, [input]);

  function newChat() {
    setActiveId(null);
    setInput("");
    setSidebarOpen(false);
    setTimeout(() => textareaRef.current?.focus(), 0);
  }

  async function deleteChat(id: string) {
    setChats((prev) => prev.filter((c) => c.id !== id));
    if (activeId === id) setActiveId(null);
    try {
      await fetch(`/api/chats/${encodeURIComponent(id)}`, { method: "DELETE" });
    } catch (err) {
      console.error("Failed to delete chat:", err);
    }
  }

  async function send(prefilled?: string) {
    const text = (prefilled ?? input).trim();
    if (!text || loading) return;

    let chatId = activeId;
    let workingChats = chats;

    if (!chatId) {
      const created: Chat = {
        id: uid(),
        title: makeTitle(text),
        messages: [],
        createdAt: Date.now(),
      };
      workingChats = [created, ...chats];
      chatId = created.id;
      setChats(workingChats);
      setActiveId(chatId);
    }

    const current = workingChats.find((c) => c.id === chatId)!;
    const nextMessages: Message[] = [
      ...current.messages,
      { role: "user", content: text },
      { role: "assistant", content: "" },
    ];

    setChats((prev) =>
      prev.map((c) => (c.id === chatId ? { ...c, messages: nextMessages } : c))
    );
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextMessages
            .slice(0, -1)
            .map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      if (!res.ok || !res.body) {
        const errText = await res.text().catch(() => "Request failed");
        setChats((prev) =>
          prev.map((c) => {
            if (c.id !== chatId) return c;
            const msgs = [...c.messages];
            msgs[msgs.length - 1] = {
              role: "assistant",
              content: `Sorry — ${errText}`,
            };
            return { ...c, messages: msgs };
          })
        );
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let acc = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        setChats((prev) =>
          prev.map((c) => {
            if (c.id !== chatId) return c;
            const msgs = [...c.messages];
            msgs[msgs.length - 1] = { role: "assistant", content: acc };
            return { ...c, messages: msgs };
          })
        );
      }

      saveChatRemote({
        id: chatId,
        title: current.title,
        createdAt: current.createdAt,
        messages: [
          ...current.messages,
          { role: "user", content: text },
          { role: "assistant", content: acc },
        ],
      });
    } catch (err) {
      setChats((prev) =>
        prev.map((c) => {
          if (c.id !== chatId) return c;
          const msgs = [...c.messages];
          msgs[msgs.length - 1] = {
            role: "assistant",
            content: `Sorry — ${(err as Error).message}`,
          };
          return { ...c, messages: msgs };
        })
      );
    } finally {
      setLoading(false);
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  }

  const messages = activeChat?.messages ?? [];
  const hasMessages = messages.length > 0;

  return (
    <div className="flex h-screen bg-[var(--muted-2)] text-[var(--foreground)]">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <button
          aria-label="Close sidebar"
          onClick={() => setSidebarOpen(false)}
          className="md:hidden fixed inset-0 z-20 bg-slate-900/30 backdrop-blur-sm"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        } md:translate-x-0 fixed md:static z-30 inset-y-0 left-0 w-[280px] bg-white border-r border-[var(--border)] flex flex-col`}
      >
        <div className="px-4 pt-4 pb-3">
          <div className="flex items-center gap-2 px-1 pb-4">
            <div className="w-8 h-8 rounded-lg bg-[var(--primary)] text-white grid place-items-center font-bold text-sm">
              W
            </div>
            <div className="leading-tight">
              <div className="font-semibold text-[15px]">Werkflows</div>
              <div className="text-xs text-[var(--muted-foreground)]">
                Knowledge Base
              </div>
            </div>
          </div>

          <button
            onClick={newChat}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white font-medium py-2.5 px-3 text-sm shadow-sm hover:shadow active:scale-[0.98]"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 5v14M5 12h14" />
            </svg>
            New chat
          </button>
        </div>

        <div className="px-3 pb-2">
          <div className="text-[11px] uppercase tracking-wider text-[var(--muted-foreground)] font-semibold px-2 pt-2 pb-1">
            Recent
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto scroll-thin px-2 pb-4">
          {sortedChats.length === 0 ? (
            <div className="px-3 py-6 text-xs text-[var(--muted-foreground)]">
              Your conversations will appear here.
            </div>
          ) : (
            <ul className="flex flex-col gap-0.5">
              {sortedChats.map((c) => {
                const isActive = c.id === activeId;
                return (
                  <li key={c.id}>
                    <div
                      className={`group flex items-center gap-2 rounded-lg px-2.5 py-2 cursor-pointer ${
                        isActive
                          ? "bg-[var(--primary-soft)] text-[var(--foreground)]"
                          : "hover:bg-[var(--muted)] text-slate-700"
                      }`}
                      onClick={() => {
                        setActiveId(c.id);
                        setSidebarOpen(false);
                      }}
                    >
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className={
                          isActive
                            ? "text-[var(--primary)]"
                            : "text-[var(--muted-foreground)]"
                        }
                      >
                        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                      </svg>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium truncate">
                          {c.title}
                        </div>
                        <div className="text-[11px] text-[var(--muted-foreground)]">
                          {formatWhen(c.createdAt)}
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteChat(c.id);
                        }}
                        aria-label="Delete chat"
                        className="opacity-0 group-hover:opacity-100 text-[var(--muted-foreground)] hover:text-red-500 p-1 rounded"
                      >
                        <svg
                          width="14"
                          height="14"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                        </svg>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </nav>

        <div className="px-4 py-3 border-t border-[var(--border)] flex items-center gap-3">
          <UserButton
            appearance={{
              elements: {
                userButtonAvatarBox: "w-8 h-8",
              },
            }}
          />
          <div className="leading-tight min-w-0">
            <div className="text-sm font-medium truncate">
              {user?.fullName ||
                user?.primaryEmailAddress?.emailAddress ||
                "Account"}
            </div>
            <div className="text-[11px] text-[var(--muted-foreground)]">
              Powered by Pinecone vector search
            </div>
          </div>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 flex flex-col min-w-0">
        <header className="h-14 flex items-center gap-3 px-4 md:px-6 border-b border-[var(--border)] bg-white/70 backdrop-blur">
          <button
            onClick={() => setSidebarOpen(true)}
            className="md:hidden p-2 -ml-2 rounded-lg hover:bg-[var(--muted)]"
            aria-label="Open sidebar"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M3 12h18M3 6h18M3 18h18" />
            </svg>
          </button>
          <h1 className="font-semibold text-[15px] truncate">
            {activeChat ? activeChat.title : "Werkflows Knowledge Base"}
          </h1>
        </header>

        <div ref={scrollerRef} className="flex-1 overflow-y-auto scroll-thin">
          <div className="mx-auto max-w-3xl px-4 md:px-6 py-8">
            {!hasMessages ? (
              <WelcomeState onPick={(q) => send(q)} loading={loading} />
            ) : (
              <div className="flex flex-col gap-5">
                {messages.map((m, i) => {
                  if (m.role === "user") {
                    return (
                      <div key={i} className="flex justify-end">
                        <div className="max-w-[85%] rounded-2xl rounded-br-md px-4 py-2.5 bg-[var(--primary)] text-white whitespace-pre-wrap shadow-sm">
                          {m.content}
                        </div>
                      </div>
                    );
                  }
                  const sources = extractSources(m.content);
                  const body = contentWithoutSources(m.content);
                  const isLast = i === messages.length - 1;
                  const streaming = loading && isLast;
                  return (
                    <div key={i} className="flex justify-start">
                      <div className="max-w-[85%] flex flex-col gap-2">
                        <div className="flex items-start gap-2.5">
                          <div className="w-7 h-7 mt-0.5 rounded-full bg-[var(--primary-soft)] text-[var(--primary)] grid place-items-center shrink-0">
                            <svg
                              width="14"
                              height="14"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d="M12 2l2.39 4.84L20 8l-4 3.9.94 5.5L12 14.77 7.06 17.4 8 11.9 4 8l5.61-1.16L12 2z" />
                            </svg>
                          </div>
                          <div className="rounded-2xl rounded-tl-md px-4 py-2.5 bg-white border border-[var(--border)] whitespace-pre-wrap leading-relaxed">
                            {body}
                            {streaming && !body && <TypingDots />}
                            {streaming && body && (
                              <span className="inline-block w-[7px] h-[14px] ml-0.5 align-[-2px] bg-[var(--primary)] animate-pulse rounded-sm" />
                            )}
                          </div>
                        </div>
                        {sources.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pl-[38px]">
                            <span className="text-[11px] text-[var(--muted-foreground)] pt-1">
                              Sources:
                            </span>
                            {sources.map((s) => (
                              <span
                                key={s}
                                className="text-[11px] px-2 py-0.5 rounded-full bg-[var(--primary-soft)] text-[var(--primary)] border border-[var(--primary)]/20 font-medium"
                              >
                                {s}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="border-t border-[var(--border)] bg-white">
          <div className="mx-auto max-w-3xl px-4 md:px-6 py-4">
            <div className="flex gap-2 items-end rounded-2xl border border-[var(--border)] bg-white focus-within:border-[var(--primary)] focus-within:ring-4 focus-within:ring-[var(--primary-soft)] px-3 py-2">
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={onKeyDown}
                rows={1}
                placeholder="Ask anything about Werkflows…"
                className="flex-1 resize-none outline-none bg-transparent py-1.5 max-h-[200px] placeholder:text-[var(--muted-foreground)]"
                disabled={loading}
              />
              <button
                onClick={() => send()}
                disabled={loading || !input.trim()}
                className="shrink-0 w-9 h-9 grid place-items-center rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white disabled:opacity-40 disabled:cursor-not-allowed active:scale-95"
                aria-label="Send"
              >
                {loading ? (
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    className="animate-spin"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  >
                    <path d="M21 12a9 9 0 1 1-6.22-8.56" />
                  </svg>
                ) : (
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M5 12h14M13 5l7 7-7 7" />
                  </svg>
                )}
              </button>
            </div>
            <div className="text-[11px] text-[var(--muted-foreground)] text-center mt-2">
              Enter to send · Shift+Enter for new line
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

function WelcomeState({
  onPick,
  loading,
}: {
  onPick: (q: string) => void;
  loading: boolean;
}) {
  return (
    <div className="py-10 md:py-16">
      <div className="mx-auto max-w-2xl text-center">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-[var(--primary)] text-white grid place-items-center shadow-lg shadow-[var(--primary)]/20 mb-5">
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
        </div>
        <h2 className="text-2xl md:text-3xl font-semibold tracking-tight">
          Ask anything about Werkflows
        </h2>
        <p className="mt-2 text-[var(--muted-foreground)]">
          Answers come straight from your Obsidian vault, with sources cited.
        </p>
      </div>

      <div className="mx-auto max-w-2xl mt-8 grid grid-cols-1 sm:grid-cols-2 gap-3">
        {SUGGESTIONS.map((s) => (
          <button
            key={s.title}
            onClick={() => onPick(s.title)}
            disabled={loading}
            className="text-left rounded-xl border border-[var(--border)] bg-white hover:border-[var(--primary)] hover:shadow-md hover:-translate-y-0.5 p-4 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <div className="font-medium text-[14px]">{s.title}</div>
            <div className="text-[12.5px] text-[var(--muted-foreground)] mt-0.5">
              {s.subtitle}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

function TypingDots() {
  return (
    <span className="inline-flex items-center gap-1 align-middle">
      <span className="w-1.5 h-1.5 rounded-full bg-[var(--muted-foreground)] animate-bounce [animation-delay:-0.3s]" />
      <span className="w-1.5 h-1.5 rounded-full bg-[var(--muted-foreground)] animate-bounce [animation-delay:-0.15s]" />
      <span className="w-1.5 h-1.5 rounded-full bg-[var(--muted-foreground)] animate-bounce" />
    </span>
  );
}
