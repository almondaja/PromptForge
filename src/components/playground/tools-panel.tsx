"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

type Analysis = {
  method: "heuristic";
  overall: number;
  checks: { id: string; label: string; score: number; detail: string; suggestion?: string }[];
  variables: string[];
};

type Optimization = {
  method: "heuristic";
  tips: string[];
  optimizedSystem: string;
  optimizedUser: string;
};

const TABS = ["Analyze", "Optimize", "Variables", "Tokens"] as const;
type Tab = (typeof TABS)[number];

export function ToolsPanel({
  systemPrompt,
  userPrompt,
  variables,
  onVariableChange,
  onApplyOptimized,
}: {
  systemPrompt: string;
  userPrompt: string;
  variables: Record<string, string>;
  onVariableChange: (name: string, value: string) => void;
  onApplyOptimized: (system: string, user: string) => void;
}) {
  const [tab, setTab] = useState<Tab>("Analyze");
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [optimization, setOptimization] = useState<Optimization | null>(null);
  const [goal, setGoal] = useState("clearer");
  const [tokens, setTokens] = useState<{ estimatedInputTokens: number; estimatedOutputTokens: number } | null>(null);
  const [busy, setBusy] = useState(false);

  const detectedVariables = [...new Set([...`${systemPrompt}\n${userPrompt}`.matchAll(/\{\{\s*([\w.-]+)\s*\}\}/g)].map((m) => m[1]))];

  useEffect(() => {
    if (tab !== "Tokens") return;
    const t = setTimeout(() => {
      fetch("/api/prompts/tokens", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ systemPrompt, userPrompt }),
      })
        .then((r) => r.json())
        .then(setTokens)
        .catch(() => setTokens(null));
    }, 400);
    return () => clearTimeout(t);
  }, [tab, systemPrompt, userPrompt]);

  const analyze = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/prompts/analyze", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ systemPrompt, userPrompt }),
      });
      const json = await res.json();
      setAnalysis(json.analysis);
    } finally {
      setBusy(false);
    }
  };

  const optimize = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/prompts/optimize", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ goal, systemPrompt, userPrompt }),
      });
      setOptimization(await res.json());
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card flex flex-col min-h-0">
      <div className="flex border-b border-border text-xs">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn(
              "px-3 py-2 transition-colors",
              tab === t ? "text-white border-b-2 border-accent" : "text-zinc-500 hover:text-zinc-300"
            )}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="p-3 overflow-auto text-xs space-y-3 max-h-64">
        {tab === "Analyze" && (
          <>
            <div className="flex items-center gap-2">
              <button className="btn-ghost !py-1 !px-2 !text-xs" onClick={analyze} disabled={busy}>
                {busy ? "Analyzing…" : "Analyze prompt"}
              </button>
              <span className="badge">heuristic, not AI</span>
            </div>
            {analysis && (
              <div className="space-y-2">
                <div className="text-zinc-400">
                  Overall: <span className="text-white font-semibold">{Math.round(analysis.overall * 100)}%</span> (rule-based score)
                </div>
                {analysis.checks.map((c) => (
                  <div key={c.id} className="space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-zinc-300">{c.label}</span>
                      <span className="text-zinc-500">{Math.round(c.score * 100)}%</span>
                    </div>
                    <div className="h-1 rounded bg-zinc-800">
                      <div className="h-1 rounded bg-accent" style={{ width: `${c.score * 100}%` }} />
                    </div>
                    <div className="text-zinc-500">{c.detail}</div>
                    {c.suggestion && <div className="text-accent-2">→ {c.suggestion}</div>}
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {tab === "Optimize" && (
          <>
            <div className="flex items-center gap-2">
              <select className="field !py-1 !text-xs" value={goal} onChange={(e) => setGoal(e.target.value)}>
                {["clearer", "concise", "structured", "technical", "role", "constraints", "coding"].map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
              <button className="btn-ghost !py-1 !px-2 !text-xs" onClick={optimize} disabled={busy}>
                Suggest
              </button>
              <span className="badge">heuristic, not AI</span>
            </div>
            {optimization && (
              <div className="space-y-2">
                <div className="grid md:grid-cols-2 gap-2">
                  <div>
                    <div className="text-zinc-500 mb-1">Original</div>
                    <pre className="whitespace-pre-wrap rounded bg-panel-2 p-2 max-h-40 overflow-auto">{userPrompt}</pre>
                  </div>
                  <div>
                    <div className="text-zinc-500 mb-1">Optimized (suggested)</div>
                    <pre className="whitespace-pre-wrap rounded bg-panel-2 p-2 max-h-40 overflow-auto">{optimization.optimizedUser}</pre>
                  </div>
                </div>
                <button
                  className="btn-primary !py-1 !px-2 !text-xs"
                  onClick={() => onApplyOptimized(optimization.optimizedSystem, optimization.optimizedUser)}
                >
                  Apply to editors
                </button>
              </div>
            )}
          </>
        )}

        {tab === "Variables" && (
          <>
            {detectedVariables.length === 0 ? (
              <div className="text-zinc-500">
                No variables. Write <code className="font-mono">{"{{name}}"}</code> in a prompt to create one.
              </div>
            ) : (
              detectedVariables.map((name) => (
                <label key={name} className="block space-y-1">
                  <span className="font-mono text-zinc-400">{`{{${name}}}`}</span>
                  <input
                    className="field !py-1 !text-xs"
                    value={variables[name] ?? ""}
                    onChange={(e) => onVariableChange(name, e.target.value)}
                  />
                </label>
              ))
            )}
          </>
        )}

        {tab === "Tokens" && (
          <div className="space-y-1 text-zinc-400">
            <div className="badge">estimate only</div>
            {tokens ? (
              <>
                <div>Estimated input tokens: <span className="text-white">{tokens.estimatedInputTokens}</span></div>
                <div>Estimated max output: <span className="text-white">{Math.round(tokens.estimatedOutputTokens)}</span></div>
              </>
            ) : (
              <div className="text-zinc-500">Type a prompt to estimate.</div>
            )}
            <div className="text-zinc-600">Exact counts come from the provider usage report after a run.</div>
          </div>
        )}
      </div>
    </div>
  );
}
