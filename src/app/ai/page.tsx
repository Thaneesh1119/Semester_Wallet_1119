"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Copy,
  Download,
  Mic,
  MicOff,
  Paperclip,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Volume2,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { downloadText, generateId } from "@/lib/utils";
import type { AIChatMessage, AIConversationItem } from "@/lib/types";

const AI_MODES: { value: AIConversationItem["mode"]; label: string }[] = [
  { value: "chat", label: "General Tutor" },
  { value: "explain", label: "Concept Explainer" },
  { value: "code", label: "Code Line-by-Line" },
  { value: "math", label: "Step-by-Step Math" },
  { value: "exam_answer", label: "Exam Answer (By Marks)" },
  { value: "viva", label: "Interactive Viva" },
  { value: "compare", label: "Compare Docs" },
];

export default function SemesterAiPage() {
  const { aiConversations, upsertItem, deleteItem, preferences, updatePreferences } = useApp();
  const [activeId, setActiveId] = useState<string | null>(aiConversations[0]?.id || null);
  const [searchChat, setSearchChat] = useState("");
  const [prompt, setPrompt] = useState("");
  const [sending, setSending] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [attachedName, setAttachedName] = useState<string | null>(null);
  const [attachedText, setAttachedText] = useState<string>("");
  const [listening, setListening] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const active = aiConversations.find((c) => c.id === activeId) || null;
  const filteredConvs = useMemo(
    () =>
      aiConversations.filter((c) =>
        searchChat.trim()
          ? `${c.title} ${c.groupLabel}`.toLowerCase().includes(searchChat.trim().toLowerCase())
          : true
      ),
    [aiConversations, searchChat]
  );

  const createNewChat = async (mode: AIConversationItem["mode"] = "chat") => {
    const conv: AIConversationItem = {
      id: generateId(),
      title: "New Study Session",
      groupLabel: "General",
      mode,
      pinned: false,
      messages: [],
      updatedAt: new Date().toISOString(),
    };
    await upsertItem("aiConversations", conv);
    setActiveId(conv.id);
    setErrorBanner(null);
    return conv;
  };

  const handleAttach = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!preferences.aiPrivacyConsent) {
      toast.info("Enable Privacy Consent below before sending attached documents to Gemini AI.");
    }
    if (f.type.startsWith("text/") || /\.(txt|c|cpp|py|java|md)$/i.test(f.name)) {
      const text = await f.text();
      setAttachedText(text.slice(0, 25000));
      setAttachedName(f.name);
      toast.success(`Attached ${f.name} for AI context.`);
    } else {
      setAttachedText(`[Attached file metadata: ${f.name}, ${f.type || "binary"}, ${f.size} bytes]`);
      setAttachedName(f.name);
      toast.info(`Attached "${f.name}". For PDF/image text extraction, paste key text or use Question Paper OCR first.`);
    }
  };

  const sendMessage = async (overrideText?: string) => {
    const text = (overrideText ?? prompt).trim();
    if (!text) return;

    if (attachedText && !preferences.aiPrivacyConsent) {
      toast.error("Please check Privacy Consent before sending attached document content to external AI services.");
      return;
    }

    setErrorBanner(null);
    let conv = active;
    if (!conv) {
      conv = await createNewChat("chat");
    }

    const userMsg: AIChatMessage = {
      id: generateId(),
      role: "user",
      content: text,
      attachments: attachedName ? [{ name: attachedName, type: "context", size: attachedText.length }] : undefined,
      createdAt: new Date().toISOString(),
    };

    const nextMessages = [...conv.messages, userMsg];
    const updatedConv: AIConversationItem = {
      ...conv,
      title: conv.messages.length === 0 ? text.slice(0, 46) : conv.title,
      messages: nextMessages,
      updatedAt: new Date().toISOString(),
    };
    await upsertItem("aiConversations", updatedConv);
    setPrompt("");
    setSending(true);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextMessages.map((m) => ({ role: m.role, content: m.content })),
          mode: updatedConv.mode,
          learningLevel: preferences.aiLearningLevel,
          responseLength: preferences.aiResponseLength,
          attachmentContext: attachedText || undefined,
          privacyConsent: preferences.aiPrivacyConsent,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorBanner(data.error || "Unable to reach Semester AI right now.");
        toast.error(data.code === "GEMINI_UNCONFIGURED" ? "GEMINI_API_KEY not configured on server." : "AI request failed.");
        return;
      }

      const aiMsg: AIChatMessage = {
        id: generateId(),
        role: "assistant",
        content: data.reply,
        createdAt: new Date().toISOString(),
      };
      await upsertItem("aiConversations", {
        ...updatedConv,
        messages: [...nextMessages, aiMsg],
        updatedAt: new Date().toISOString(),
      });
      setAttachedName(null);
      setAttachedText("");
    } catch {
      setErrorBanner("Network error communicating with /api/ai/chat.");
    } finally {
      setSending(false);
    }
  };

  const toggleVoiceDictation = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
        onend: () => void;
        onerror: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
        onend: () => void;
        onerror: () => void;
        start: () => void;
      };
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Rec) {
      toast.error("English voice dictation is not supported in this browser (try Chrome or Edge).");
      return;
    }
    const recognition = new Rec();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    setListening(true);
    recognition.onresult = (event) => {
      const spoken = event.results[0]?.[0]?.transcript || "";
      setPrompt((p) => (p ? `${p} ${spoken}` : spoken));
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognition.start();
  };

  const readAloud = (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      toast.error("Read-aloud is not supported in this browser.");
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "en-US";
    window.speechSynthesis.speak(utter);
  };

  const exportChat = (conv: AIConversationItem) => {
    const md = `# ${conv.title}\nMode: ${conv.mode}\n\n${conv.messages
      .map((m) => `### ${m.role === "user" ? "Student" : "Semester AI"}\n${m.content}\n`)
      .join("\n")}`;
    downloadText(md, `${conv.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.md`, "text/markdown");
  };

  return (
    <AppShell>
      <div className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.24em] text-champagne">
              English-Only • Server-Side Gemini API
            </p>
            <h1 className="mt-1 font-display text-4xl sm:text-5xl uppercase tracking-wide embossed-text">
              Semester AI Assistant
            </h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              value={preferences.aiLearningLevel}
              onChange={(e) =>
                updatePreferences({ aiLearningLevel: e.target.value as typeof preferences.aiLearningLevel })
              }
              className="h-9 rounded-xl border border-input bg-card px-3 text-xs"
            >
              <option value="beginner">Level: Beginner</option>
              <option value="intermediate">Level: Intermediate</option>
              <option value="advanced">Level: Advanced</option>
            </select>
            <select
              value={preferences.aiResponseLength}
              onChange={(e) =>
                updatePreferences({ aiResponseLength: e.target.value as typeof preferences.aiResponseLength })
              }
              className="h-9 rounded-xl border border-input bg-card px-3 text-xs"
            >
              <option value="concise">Length: Concise</option>
              <option value="balanced">Length: Balanced</option>
              <option value="detailed">Length: Detailed</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 min-h-[68vh]">
          {/* Conversation History Sidebar */}
          <aside className="lg:col-span-3 rounded-2xl border border-border bg-card/85 p-3 flex flex-col gap-3">
            <Button variant="ivory" size="sm" onClick={() => createNewChat("chat")} className="w-full">
              <Plus className="h-4 w-4" /> New Chat
            </Button>
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={searchChat}
                onChange={(e) => setSearchChat(e.target.value)}
                placeholder="Search chats..."
                className="h-9 pl-8 text-xs"
              />
            </div>
            <div className="flex-1 overflow-y-auto space-y-1.5 max-h-[50vh]">
              {filteredConvs.map((c) => (
                <div
                  key={c.id}
                  onClick={() => setActiveId(c.id)}
                  className={`group flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs cursor-pointer transition-colors ${
                    active?.id === c.id
                      ? "bg-primary text-ivory-200 border border-ivory-200/20"
                      : "hover:bg-secondary/60 text-muted-foreground"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-medium truncate text-foreground">{c.title}</div>
                    <div className="text-[10px] opacity-70 capitalize">{c.mode.replace("_", " ")}</div>
                  </div>
                  <div className="flex items-center gap-1 opacity-70 group-hover:opacity-100">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        exportChat(c);
                      }}
                      aria-label="Export conversation"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteItem("aiConversations", c.id);
                        if (activeId === c.id) setActiveId(null);
                      }}
                      aria-label="Delete conversation"
                    >
                      <Trash2 className="h-3.5 w-3.5 hover:text-rose-300" />
                    </button>
                  </div>
                </div>
              ))}
              {filteredConvs.length === 0 && (
                <p className="text-xs text-muted-foreground text-center py-6">
                  No saved conversations yet.
                </p>
              )}
            </div>
          </aside>

          {/* Main Chat Panel */}
          <section className="lg:col-span-9 rounded-2xl border border-border bg-card/85 flex flex-col overflow-hidden">
            {/* Mode Strip */}
            <div className="flex flex-wrap items-center gap-1.5 px-4 py-3 border-b border-border">
              {AI_MODES.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => {
                    if (active) upsertItem("aiConversations", { ...active, mode: m.value });
                    else createNewChat(m.value);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-medium border transition-colors ${
                    (active?.mode || "chat") === m.value
                      ? "bg-primary text-ivory-200 border-ivory-200/25"
                      : "border-border text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4 min-h-[340px] max-h-[54vh]">
              {errorBanner && (
                <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-4 text-xs text-amber-100 flex gap-2.5 leading-relaxed">
                  <AlertCircle className="h-4 w-4 text-amber-300 shrink-0 mt-0.5" />
                  <div>{errorBanner}</div>
                </div>
              )}

              {!active || active.messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-3">
                  <Badge variant="champagne">Secure Server-Side Gemini Endpoint</Badge>
                  <h2 className="font-serif text-2xl">Ask anything academic</h2>
                  <p className="text-sm text-muted-foreground max-w-md">
                    Explain concepts from scratch, step through C/Python/Java code line by line,
                    solve math step by step, run interactive viva practice, or draft exam-structured
                    answers.
                  </p>
                </div>
              ) : (
                active.messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col gap-1.5 ${
                      msg.role === "user" ? "items-end" : "items-start"
                    }`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                        msg.role === "user"
                          ? "bg-primary text-ivory-200 border border-ivory-200/20"
                          : "bg-background/70 border border-border text-foreground"
                      }`}
                    >
                      {msg.content}
                    </div>
                    {msg.role === "assistant" && (
                      <div className="flex items-center gap-2 px-1 text-[11px] text-muted-foreground">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(msg.content);
                            toast.success("Copied response.");
                          }}
                          className="inline-flex items-center gap-1 hover:text-foreground"
                        >
                          <Copy className="h-3 w-3" /> Copy
                        </button>
                        <button
                          type="button"
                          onClick={() => readAloud(msg.content)}
                          className="inline-flex items-center gap-1 hover:text-foreground"
                        >
                          <Volume2 className="h-3 w-3" /> Read Aloud (EN)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const lastUser = [...active.messages].reverse().find((m) => m.role === "user");
                            if (lastUser) sendMessage(lastUser.content);
                          }}
                          className="inline-flex items-center gap-1 hover:text-foreground"
                        >
                          <RefreshCw className="h-3 w-3" /> Regenerate
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
              {sending && (
                <div className="text-xs text-champagne animate-pulse">Thinking with Gemini...</div>
              )}
            </div>

            {/* Composer & Privacy Consent */}
            <div className="border-t border-border p-3 md:p-4 space-y-2.5 bg-background/35">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={preferences.aiPrivacyConsent}
                    onChange={(e) => updatePreferences({ aiPrivacyConsent: e.target.checked })}
                    className="accent-[#790B13]"
                  />
                  <ShieldCheck className="h-3.5 w-3.5 text-champagne" />
                  <span>I consent to sending attached document excerpts to Gemini AI.</span>
                </label>
                {attachedName && <Badge variant="champagne">Attached: {attachedName}</Badge>}
              </div>

              <div className="flex items-end gap-2">
                <input ref={fileRef} type="file" accept=".txt,.c,.cpp,.py,.java,.md,.pdf" className="hidden" onChange={handleAttach} />
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  onClick={() => fileRef.current?.click()}
                  title="Attach file context"
                >
                  <Paperclip className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant={listening ? "destructive" : "outline"}
                  onClick={toggleVoiceDictation}
                  title="English Voice Dictation"
                >
                  {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                </Button>
                <Textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      sendMessage();
                    }
                  }}
                  placeholder="Ask a question, paste code to explain line by line, or type an exam prompt..."
                  className="min-h-[44px] max-h-32 py-2.5 flex-1"
                />
                <Button variant="ivory" size="icon" onClick={() => sendMessage()} disabled={sending} title="Send message">
                  <Send className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
