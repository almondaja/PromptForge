"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronDown, Download, ExternalLink, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

type Experiment = {
  id: string;
  title: string;
  model: string;
  status: string;
  systemPrompt: string;
  userPrompt: string;
  response: string | null;
  error: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  durationMs: number | null;
  parameters: Record<string, unknown>;
  createdAt: string;
  results: { model: string; durationMs: number | null }[];
};

export default function HistoryPage() {
  const [experiments, setExperiments] = useState<Experiment[]>([]);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const router = useRouter();

  const load = () => {
    fetch("/api/experiments")
      .then((r) => r.json())
      .then((d) => setExperiments(d.experiments ?? []));
  };
  useEffect(load, []);

  const filtered = useMemo(
    () =>
      experiments.filter(
        (e) =>
          (!status || e.status === status) &&
          (!q || `${e.title} ${e.model} ${e.userPrompt}`.toLowerCase().includes(q.toLowerCase()))
      ),
    [experiments, q, status]
  );

  const reopen = (e: Experiment) => {
    localStorage.setItem(
      "pf-reopen",
      JSON.stringify({ systemPrompt: e.systemPrompt, userPrompt: e.userPrompt, model: e.model })
    );
    router.push("/playground");
  };

  const remove = async (id: string) => {
    if (!window.confirm("Delete this experiment?")) return;
    await fetch(`/api/experiments/${id}`, { method: "DELETE" });
    load();
  };

  return (
    <div className="p-6 md:p-10 space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold">Experiment History</h1>
          <p className="text-zinc-400 text-sm mt-1">Every run is stored with its prompt, model, usage and duration.</p>
        </div>
        <div className="flex gap-2">
          <a className="btn-ghost" href="/api/export?format=json" download>
            <Download className="h-4 w-4" /> JSON
          </a>
          <a className="btn-ghost" href="/api/export?format=csv" download>
            <Download className="h-4 w-4" /> CSV
          </a>
        </div>
      </header>

      <div className="flex flex-wrap gap-2">
        <input className="field max-w-sm" placeholder="Search title, model, prompt…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="field max-w-40" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          <option value="success">Success</option>
          <option value="error">Error</option>
          <option value="running">Running</option>
        </select>
      </div>

      <div className="space-y-2">
        {filtered.map((e) => (
          <div key={e.id} id={e.id} className="card">
            <button className="w-full flex flex-wrap items-center gap-3 p-3 text-left" onClick={() => setOpenId(openId === e.id ? null : e.id)}>
              <ChevronDown className={cn("h-4 w-4 text-zinc-500 transition-transform", openId === e.id && "rotate-180")} />
              <div className="min-w-0 flex-1">
                <div className="font-medium truncate">{e.title}</div>
                <div className="text-xs text-zinc-500">
                  {e.model} · {new Date(e.createdAt).toLocaleString()} · {e.durationMs != null ? `${(e.durationMs / 1000).toFixed(2)}s` : "—"} · in {e.inputTokens ?? "—"} / out {e.outputTokens ?? "—"}
                </div>
              </div>
              <span className={cn("badge", e.status === "success" && "border-emerald-500/40 text-emerald-400", e.status === "error" && "border-rose-500/40 text-rose-400")}>
                {e.status}
              </span>
            </button>
            {openId === e.id && (
              <div className="border-t border-border p-3 space-y-3 text-xs">
                <div className="grid md:grid-cols-2 gap-2">
                  <div>
                    <div className="text-zinc-500 mb-1">System prompt</div>
                    <pre className="whitespace-pre-wrap bg-panel-2 p-2 rounded max-h-40 overflow-auto">{e.systemPrompt || "(none)"}</pre>
                  </div>
                  <div>
                    <div className="text-zinc-500 mb-1">User prompt</div>
                    <pre className="whitespace-pre-wrap bg-panel-2 p-2 rounded max-h-40 overflow-auto">{e.userPrompt}</pre>
                  </div>
                </div>
                <div>
                  <div className="text-zinc-500 mb-1">Parameters</div>
                  <pre className="bg-panel-2 p-2 rounded">{JSON.stringify(e.parameters)}</pre>
                </div>
                <div>
                  <div className="text-zinc-500 mb-1">Response</div>
                  {e.error && <div className="text-rose-400 mb-1">{e.error}</div>}
                  <pre className="whitespace-pre-wrap bg-panel-2 p-2 rounded max-h-80 overflow-auto">{e.response || "(empty)"}</pre>
                </div>
                {e.results.length > 0 && (
                  <div>
                    <div className="text-zinc-500 mb-1">Per-model results</div>
                    {e.results.map((r, i) => (
                      <div key={i} className="flex justify-between border-b border-border py-1 last:border-0">
                        <span className="font-mono">{r.model}</span>
                        <span className="text-zinc-500">{r.durationMs != null ? `${(r.durationMs / 1000).toFixed(2)}s` : "—"}</span>
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex gap-2">
                  <button className="btn-ghost !py-1 !text-xs" onClick={() => reopen(e)}>
                    <ExternalLink className="h-3.5 w-3.5" /> Reopen in playground
                  </button>
                  <button className="btn-ghost !py-1 !text-xs hover:!text-rose-400" onClick={() => remove(e.id)}>
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
        {!filtered.length && <div className="card p-8 text-center text-zinc-500 text-sm">No experiments match.</div>}
      </div>
    </div>
  );
}