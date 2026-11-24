"use client";

import { ArrowUpIcon, SquareIcon } from "lucide-react";
import { useState } from "react";

export function Composer({ onSend, onStop, busy, placeholder }: { onSend: (text: string) => void; onStop: () => void; busy: boolean; placeholder: string }) {
  const [value, setValue] = useState("");
  return (
    <form
      className="flex items-end gap-2 rounded-3xl border border-neutral-300 bg-white p-2 shadow-sm focus-within:border-neutral-900"
      onSubmit={(e) => {
        e.preventDefault();
        if (busy || !value.trim()) return;
        onSend(value.trim());
        setValue("");
      }}
    >
      <textarea
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            e.currentTarget.form?.requestSubmit();
          }
        }}
        rows={1}
        maxLength={1000}
        placeholder={placeholder}
        aria-label="Message"
        className="max-h-32 min-h-10 flex-1 resize-none bg-transparent px-3 py-2 text-sm outline-none"
      />
      {busy ? (
        <button type="button" onClick={onStop} aria-label="Stop" className="rounded-full bg-neutral-200 p-2.5">
          <SquareIcon className="size-4" />
        </button>
      ) : (
        <button type="submit" disabled={!value.trim()} aria-label="Send" className="rounded-full bg-neutral-900 p-2.5 text-white disabled:opacity-30">
          <ArrowUpIcon className="size-4" />
        </button>
      )}
    </form>
  );
}
