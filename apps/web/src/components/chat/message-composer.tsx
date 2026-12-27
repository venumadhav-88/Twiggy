"use client";

import React, { useEffect, useState } from "react";
import { Send, Square } from "lucide-react";
import { Button } from "@/components/ui/button";

export const SUGGESTED_PROMPTS = [
  "Find spicy vegetarian food under ₹300 in Bengaluru.",
  "Show Jain-friendly restaurants open right now.",
  "What is currently in my cart?",
  "Prepare my order preview.",
];

export function MessageComposer({
  isBusy,
  disabled = false,
  onSend,
  onStop,
  showPrompts,
  initialPrompt,
}: {
  isBusy: boolean;
  disabled?: boolean;
  onSend: (text: string) => void;
  onStop: () => void;
  showPrompts?: boolean;
  initialPrompt?: string;
}) {
  const [text, setText] = useState(initialPrompt ?? "");
  const maxLength = 4000;

  useEffect(() => {
    if (initialPrompt) {
      setText((curr) => (curr.trim() ? curr : initialPrompt));
    }
  }, [initialPrompt]);

  function submit() {
    const trimmed = text.trim();
    if (!trimmed || isBusy || disabled || trimmed.length > maxLength) return;
    onSend(trimmed);
    setText("");
  }

  return (
    <div className="border-t border-border bg-surface p-3.5 sm:px-6 sm:py-4">
      {showPrompts ? (
        <div className="mx-auto mb-3 flex max-w-3xl flex-wrap gap-1.5">
          {SUGGESTED_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={isBusy || disabled}
              onClick={() => onSend(prompt)}
              className="rounded-full border border-border-strong bg-background px-3 py-1 text-[11px] font-medium text-foreground transition hover:border-primary hover:bg-primary-soft/50 disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
        </div>
      ) : null}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="mx-auto flex max-w-3xl items-end gap-2 rounded-xl border border-border-strong bg-background p-2 focus-within:border-primary focus-within:ring-1 focus-within:ring-primary/25"
      >
        <label htmlFor="genie-composer" className="sr-only">
          Message Genie
        </label>
        <textarea
          id="genie-composer"
          rows={1}
          maxLength={maxLength}
          disabled={disabled}
          placeholder="Ask Genie for dishes or menus…"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
          className="max-h-36 min-h-[40px] flex-1 resize-none overflow-y-auto bg-transparent px-2.5 py-2.5 text-sm leading-5 text-foreground placeholder:truncate placeholder:text-subtle-foreground focus:outline-none disabled:opacity-50"
        />
        {isBusy ? (
          <Button
            type="button"
            variant="danger"
            size="icon"
            onClick={onStop}
            aria-label="Stop generation"
            title="Stop generation"
          >
            <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
          </Button>
        ) : (
          <Button
            type="submit"
            size="icon"
            disabled={disabled || !text.trim()}
            aria-label="Send message"
            title="Send message"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
          </Button>
        )}
      </form>
      <div className="mx-auto mt-1.5 flex max-w-3xl items-center justify-between px-1 text-[10px] text-subtle-foreground">
        <span>Enter to send · Shift+Enter for new line</span>
        <span>
          {text.length > 0 ? `${text.length}/${maxLength}` : "Live Gemini + remote MCP"}
        </span>
      </div>
    </div>
  );
}
