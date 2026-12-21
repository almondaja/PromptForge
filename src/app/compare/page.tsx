"use client";

import { useMemo, useState } from "react";
import { GitCompareArrows, Play, Plus, X } from "lucide-react";
import { ModelInput, ProviderSelect, useModels, useProviders } from "@/components/provider-select";
import { cn } from "@/lib/utils";

type Result = {
  model: string;
  response: string;
  error?: string;
  inputTokens?: number;
  outputTokens?: number;
  durationMs: number;
};

export default function ComparePage() {
  const providers = useProviders();
  const [providerId, setProviderId] = useState("");
  const { models, loading } = useModels(providerId);
  const [selected, setSelected] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [systemPrompt, setSystemPrompt] = useState("");
  const [userPrompt, setUserPrompt] = useState("");
  const [temperature, setTemperature] = useState(0.7);
  const [maxTokens, setMaxTokens] = useState(1024);
  const [topP, setTopP] = useState(1);
  const [results, setResults] = useState<Result[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filled = selected.filter(Boolean);

  const run = async () => {
    setBusy(true);
    setError(null);
    setResults([]);
    try {
      const res = await fetch("/api/compare", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ providerId, models: filled, systemPrompt, userPrompt, temperature, maxTokens, topP }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      setResults(json.results);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed");
    } finally {
      setBusy(false);
    }
  };

  // Line-diff aid: a line is "unique" when no other response contains it.
  const uniqueLines = useMemo(() => {
    const map = new Map<string, Set<number>>();
    results.forEach((r, idx) => {
      const lines = new Set(r.response.split(/\r?\n/).map((l) => l.trim()).filter(Boolean));
      for (const line of lines) {
        if (!map.has(line)) map.set(line, new Set());
        map.get(line)!.add(idx);
      }
    });
    return map;
  }, [results]);
  return (
    <div className="p-6 md:p-10 space-y-6">
      <header>
        <h1 className="text-2xl md:text-3xl font-bold flex items-center gap-2">
          <GitCompareArrows className="h-6 w-6 text-accent" /> Model Comparison
        </h1>
        <p className="text-zinc-400 text-sm mt-1">
          Same prompt, 2–4 models, concurrent requests. Metrics are measured per request; pricing is not configured.
        </p>
      </header>

      <div className="card p-4 space-y-3">
        <div className="flex flex-wrap gap-2">
          <ProviderSelect
            providers={providers}
            value={providerId}
            onChange={(id) => {
              setProviderId(id);
              setSelected([]);
            }}
            className="field !w-auto min-w-40"
          />
          <div className="flex-1 min-w-40">
            <ModelInput models={models} loading={loading} value={draft} onChange={setDraft} listId="compare-models" placeholder="Add model id…" />
          </div>
          <button
            className="btn-ghost"
            onClick={() => {
              const m = draft.trim();
              if (!m || selected.includes(m) || selected.length >= 4) return;
              setSelected([...selected, m]);
              setDraft("");
            }}
            disabled={!draft.trim() || selected.length >= 4}
          >
            <Plus className="h-4 w-4" /> Add
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {filled.map((m) => (
            <span key={m} className="badge !text-xs">
              {m}
              <button onClick={() => setSelected(selected.filter((s) => s !== m))} aria-label={`Remove ${m}`}>
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
          {filled.length < 2 && <span className="text-xs text-zinc-500">Add at least 2 models.</span>}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <textarea className="field font-mono !text-xs min-h-20" placeholder="System prompt (optional)" value={systemPrompt} onChange={(e) => setSystemPrompt(e.target.value)} />
          <textarea className="field font-mono !text-xs min-h-20" placeholder="User prompt" value={userPrompt} onChange={(e) => setUserPrompt(e.target.value)} />
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="flex items-center gap-1">Temp <input type="number" step="0.1" className="field !w-20 !py-1" value={temperature} onChange={(e) => setTemperature(Number(e.target.value))} /></label>
          <label className="flex items-center gap-1">Max tokens <input type="number" step="64" className="field !w-24 !py-1" value={maxTokens} onChange={(e) => setMaxTokens(Number(e.target.value))} /></label>
          <label className="flex items-center gap-1">Top-p <input type="number" step="0.05" min={0} max={1} className="field !w-20 !py-1" value={topP} onChange={(e) => setTopP(Number(e.target.value))} /></label>
          <button className="btn-primary ml-auto" onClick={run} disabled={busy || filled.length < 2 || !providerId || !userPrompt.trim()}>
            <Play className="h-4 w-4" /> {busy ? "Running…" : "Run comparison"}
          </button>
        </div>
      </div>

      {error && <div className="card border-rose-500/40 p-3 text-sm text-rose-300">{error}</div>}

      {results.length > 0 && (
        <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-4">
          {results.map((r, idx) => {
            const estOut = Math.round(r.response.length / 4);
            const uniqueCount = [...uniqueLines.values()].filter((set) => set.size === 1 && set.has(idx)).length;
            return (
              <div key={r.model} className="card flex flex-col min-h-64">
                <div className="border-b border-border p-2 text-xs font-mono truncate">{r.model}</div>
                <div className="p-2 text-[11px] text-zinc-500 grid grid-cols-2 gap-1 border-b border-border">
                  <span>⏱ {(r.durationMs / 1000).toFixed(2)}s <em className="text-zinc-600">measured</em></span>
                  <span>len {r.response.length} chars</span>
                  <span>in {r.inputTokens ?? "—"} <em className="text-zinc-600">usage</em></span>
                  <span>out {r.outputTokens ?? "—"} <em className="text-zinc-600">usage</em></span>
                  <span>est out ≈{estOut} <em className="text-zinc-600">estimate</em></span>
                  <span>cost n/a <em className="text-zinc-600">no pricing data</em></span>
                  <span className="col-span-2">unique lines: {uniqueCount}</span>
                </div>
                <div className="p-2 overflow-auto text-xs flex-1">
                  {r.error && <div className="text-rose-400 mb-2">{r.error}</div>}
                  {r.response.split(/\r?\n/).map((line, i) => (
                    <div
                      key={i}
                      className={cn("whitespace-pre-wrap", uniqueLines.get(line.trim())?.size === 1 && line.trim() && "bg-accent/15")}
                    >
                      {line || " "}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
