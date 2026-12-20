"use client";

import { AlertTriangle, Clock, Coins, Cpu } from "lucide-react";
import { Markdown } from "@/components/markdown";
import { cn } from "@/lib/utils";

export type RunStatus = "idle" | "streaming" | "done" | "error" | "stopped";

export function ResponsePanel({
  status,
  response,
  error,
  inputTokens,
  outputTokens,
  durationMs,
  model,
}: {
  status: RunStatus;
  response: string;
  error: string | null;
  inputTokens?: number;
  outputTokens?: number;
  durationMs?: number;
  model: string;
}) {
  const statusLabel: Record<RunStatus, string> = {
    idle: "Idle",
    streaming: "Streaming…",
    done: "Completed",
    error: "Failed",
    stopped: "Stopped",
  };
  return (
    <div className="card flex flex-col h-full min-h-0">
      <div className="flex items-center justify-between border-b border-border px-3 py-2 text-xs">
        <div className="flex items-center gap-2 text-zinc-400">
          <Cpu className="h-3.5 w-3.5" /> {model || "no model"}
        </div>
        <span
          className={cn(
            "badge",
            status === "streaming" && "border-accent/50 text-accent",
            status === "done" && "border-emerald-500/40 text-emerald-400",
            status === "error" && "border-rose-500/40 text-rose-400",
            status === "stopped" && "border-amber-500/40 text-amber-400"
          )}
        >
          {statusLabel[status]}
        </span>
      </div>

      <div className="flex-1 overflow-auto p-3 text-sm">
        {error && (
          <div className="mb-3 flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-2 text-rose-300 text-xs">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {error}
          </div>
        )}
        {response ? (
          <Markdown text={response} />
        ) : (
          <div className="text-zinc-500 text-xs">
            {status === "streaming" ? "Waiting for first token…" : "Run a prompt to see the response here."}
          </div>
        )}
      </div>

      <div className="border-t border-border px-3 py-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-zinc-500">
        <span className="inline-flex items-center gap-1">
          <Clock className="h-3 w-3" /> {durationMs != null ? `${(durationMs / 1000).toFixed(2)} s` : "—"}
          <span className="text-zinc-600">(measured)</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <Coins className="h-3 w-3" /> in {inputTokens ?? "—"} / out {outputTokens ?? "—"}
          <span className="text-zinc-600">(provider usage)</span>
        </span>
      </div>
    </div>
  );
}
