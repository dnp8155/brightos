"use client";

import React, { useState } from "react";
import { Bot, Send, X } from "lucide-react";

interface ChatMsg {
  role: "user" | "assistant";
  content: string;
}

export function AIChatbot() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: "assistant",
      content: "Hi! I'm BrightLoop AI. Ask me anything about finding leads, writing cold pitches, or closing deals."
    }
  ]);

  const sendMessage = async (text?: string) => {
    const msg = (text ?? input).trim();
    if (!msg || loading) return;
    if (!text) setInput("");

    setMessages((prev) => [...prev, { role: "user", content: msg }]);
    setLoading(true);
    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: msg })
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: data.reply || data.error || "No response" }
      ]);
    } catch {
      setMessages((prev) => [...prev, { role: "assistant", content: "Network error. Please try again." }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {open ? (
        <div className="w-80 sm:w-96 h-[440px] bg-white border border-zinc-200 rounded-2xl shadow-xl flex flex-col overflow-hidden">
          <div className="px-4 py-3 bg-zinc-900 text-white flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold">
              <Bot size={16} /> BrightLoop AI Assistant
            </div>
            <button onClick={() => setOpen(false)} className="text-zinc-400 hover:text-white">
              <X size={15} />
            </button>
          </div>

          <div className="flex-1 p-3 space-y-2.5 overflow-y-auto bg-zinc-50 text-xs">
            {messages.map((m, i) => (
              <div
                key={i}
                className={`p-2.5 rounded-xl max-w-[85%] whitespace-pre-wrap ${
                  m.role === "user"
                    ? "ml-auto bg-zinc-900 text-white"
                    : "bg-white border border-zinc-200 text-zinc-800"
                }`}
              >
                {m.content}
              </div>
            ))}
            {loading && <div className="text-[11px] text-zinc-400">Thinking...</div>}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-2.5 bg-white border-t border-zinc-200 flex items-center gap-2"
          >
            <input
              type="text"
              placeholder="Ask BrightLoop AI..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              className="flex-1 px-3 py-1.5 rounded-lg bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="p-2 rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 disabled:opacity-50"
            >
              <Send size={13} />
            </button>
          </form>
        </div>
      ) : (
        <button
          onClick={() => setOpen(true)}
          className="px-4 py-2.5 rounded-full bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold shadow-lg flex items-center gap-2"
        >
          <Bot size={16} /> Ask AI
        </button>
      )}
    </div>
  );
}
