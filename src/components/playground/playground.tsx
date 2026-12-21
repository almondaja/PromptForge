"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Eraser, Play, Save, Square } from "lucide-react";
import { LibraryPanel, type PromptRecord } from "./library-panel";
import { ResponsePanel, type RunStatus } from "./response-panel";
import { SavePromptDialog, type SavePayload } from "./save-prompt-dialog";
import { ToolsPanel } from "./tools-panel";
import { ModelInput, ProviderSelect, useModels, useProviders } from "@/components/provider-select";

type Usage = { inputTokens?: number; outputTokens?: number };

export function Playground() {
  const providers = useProviders();
  const [providerId, setProviderId] = useState("");
  const { models, loading: modelsLoading } = useModels(providerId);
  const [model, setModel] = useState("");

  const [systemPrompt, setSystemPrompt] = useState("");
  const [userPrompt, setUserPrompt] = useState("");
  const [temperature, setTemperature] = useState(0.7);
  const [maxTokens, setMaxTokens] = useState(1024);
  const [topP, setTopP] = useState(1);

  const [status, setStatus] = useState<RunStatus>("idle");
  const [response, setResponse] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [usage, setUsage] = useState<Usage>({});
  const [durationMs, setDurationMs] = useState<number | undefined>();
  const [variables, setVariables] = useState<Record<string, string>>({});
  const [libraryRefresh, setLibraryRefresh] = useState(0);
  const [folders, setFolders] = useState<{ id: string; name: string }[]>([]);
  const [saveOpen, setSaveOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const flash = useCallback((msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3000);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const reopen = localStorage.getItem("pf-reopen");
        if (reopen) {
          const d = JSON.parse(reopen) as { systemPrompt?: string; userPrompt?: string; model?: string };
          setSystemPrompt(d.systemPrompt ?? "");
          setUserPrompt(d.userPrompt ?? "");
          if (d.model) setModel(d.model);
          localStorage.removeItem("pf-reopen");
          return;
        }
        const raw = localStorage.getItem("pf-draft");
        if (raw) {
          const d = JSON.parse(raw) as { systemPrompt?: string; userPrompt?: string };
          setSystemPrompt(d.systemPrompt ?? "");
          setUserPrompt(d.userPrompt ?? "");
        }
      } catch {
        // ignore corrupt draft
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      localStorage.setItem("pf-draft", JSON.stringify({ systemPrompt, userPrompt }));
    }, 500);
    return () => clearTimeout(t);
  }, [systemPrompt, userPrompt]);

  useEffect(() => {
    fetch("/api/folders")
      .then((r) => r.json())
      .then((d) => setFolders(d.folders ?? []));
  }, []);

  const fillVariables = useCallback(
    (text: string) => text.replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (_, name: string) => variables[name] ?? ""),
    [variables]
  );

  const run = useCallback(async () => {
    if (status === "streaming") return;
    setResponse("");
    setError(null);
    setUsage({});
    setDurationMs(undefined);

    if (!providerId || !model.trim()) {
      setStatus("error");
      setError("Select a provider and enter a model id first.");
      return;
    }
    const controller = new AbortController();
    abortRef.current = controller;
    setStatus("streaming");
    const started = Date.now();

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          providerId,
          model: model.trim(),
          systemPrompt: fillVariables(systemPrompt),
          userPrompt: fillVariables(userPrompt),
          temperature,
          maxTokens,
          topP,
        }),
      });
      if (!res.ok || !res.body) {
        const json = await res.json().catch(() => null);
        throw new Error(json?.error ?? `HTTP ${res.status}`);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let failed = false;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";
        for (const part of parts) {
          const line = part.split("\n").find((l) => l.startsWith("data:"));
          if (!line) continue;
          const event = JSON.parse(line.slice(5).trim());
          if (event.type === "text") setResponse((r) => r + event.text);
          else if (event.type === "usage") setUsage({ inputTokens: event.inputTokens, outputTokens: event.outputTokens });
          else if (event.type === "error") {
            failed = true;
            setError(event.message);
          } else if (event.type === "done") {
            setDurationMs(event.durationMs ?? Date.now() - started);
            setStatus(event.stopped ? "stopped" : failed ? "error" : "done");
          }
        }
      }
    } catch (e) {
      if (controller.signal.aborted) {
        setStatus("stopped");
        setDurationMs(Date.now() - started);
      } else {
        setStatus("error");
        setError(e instanceof Error ? e.message : "Request failed");
      }
    } finally {
      abortRef.current = null;
    }
  }, [providerId, model, systemPrompt, userPrompt, temperature, maxTokens, topP, fillVariables, status]);

  const stop = () => abortRef.current?.abort();

  const clear = () => {
    setResponse("");
    setError(null);
    setUsage({});
    setDurationMs(undefined);
    setStatus("idle");
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        run();
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "n") {
        e.preventDefault();
        setSystemPrompt("");
        setUserPrompt("");
        setResponse("");
        setError(null);
        setUsage({});
        setDurationMs(undefined);
        setStatus("idle");
        localStorage.removeItem("pf-draft");
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        setSaveOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [run]);

  const savePrompt = async (payload: SavePayload) => {
    const res = await fetch("/api/prompts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: payload.name,
        description: payload.description,
        systemPrompt,
        userPrompt,
        tags: payload.tags.split(",").map((t) => t.trim()).filter(Boolean),
        category: payload.category || "general",
        folderId: payload.folderId,
        variables,
      }),
    });
    if (!res.ok) {
      flash("Failed to save prompt");
      return;
    }
    setSaveOpen(false);
    setLibraryRefresh((k) => k + 1);
    flash("Prompt saved");
  };

  const loadPrompt = (p: PromptRecord) => {
    setSystemPrompt(p.systemPrompt);
    setUserPrompt(p.userPrompt);
    flash(`Loaded "${p.name}"`);
  };

  return (
    <div className="p-4 md:p-6 grid gap-4 xl:grid-cols-[260px_minmax(0,1fr)_minmax(0,1fr)] xl:items-start">
      <div className="xl:h-[calc(100vh-3rem)] xl:sticky xl:top-6 flex flex-col min-h-0">
        <LibraryPanel refreshKey={libraryRefresh} onLoad={loadPrompt} />
      </div>

      <section className="space-y-3 min-w-0">
        <div className="flex flex-wrap gap-2">
          <ProviderSelect
            providers={providers}
            value={providerId}
            onChange={(id) => {
              setProviderId(id);
              setModel("");
            }}
            className="field !w-auto min-w-40"
          />
          <div className="flex-1 min-w-40">
            <ModelInput models={models} loading={modelsLoading} value={model} onChange={setModel} listId="models-single" />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 text-xs">
          <label className="card p-2 space-y-1">
            <span className="text-zinc-500">Temperature</span>
            <input type="number" step="0.1" min={0} max={2} className="field !py-1" value={temperature} onChange={(e) => setTemperature(Number(e.target.value))} />
          </label>
          <label className="card p-2 space-y-1">
            <span className="text-zinc-500">Max tokens</span>
            <input type="number" step="64" min={1} className="field !py-1" value={maxTokens} onChange={(e) => setMaxTokens(Number(e.target.value))} />
          </label>
          <label className="card p-2 space-y-1">
            <span className="text-zinc-500">Top-p</span>
            <input type="number" step="0.05" min={0} max={1} className="field !py-1" value={topP} onChange={(e) => setTopP(Number(e.target.value))} />
          </label>
        </div>

        <div className="card p-3 space-y-2">
          <div className="text-xs text-zinc-500 flex justify-between">
            <span>System prompt</span>
            <span>{systemPrompt.length} chars</span>
          </div>
          <textarea
            className="field font-mono !text-xs min-h-24 resize-y"
            value={systemPrompt}
            onChange={(e) => setSystemPrompt(e.target.value)}
            placeholder="You are a…"
          />
          <div className="text-xs text-zinc-500 flex justify-between">
            <span>User prompt</span>
            <span>{userPrompt.length} chars</span>
          </div>
          <textarea
            className="field font-mono !text-xs min-h-40 resize-y"
            value={userPrompt}
            onChange={(e) => setUserPrompt(e.target.value)}
            placeholder="Explain {{topic}} like I am five."
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button className="btn-primary" onClick={run} disabled={status === "streaming"}>
            <Play className="h-4 w-4" /> Run
          </button>
          <button className="btn-ghost" onClick={stop} disabled={status !== "streaming"}>
            <Square className="h-4 w-4" /> Stop
          </button>
          <button className="btn-ghost" onClick={clear}>
            <Eraser className="h-4 w-4" /> Clear
          </button>
          <button className="btn-ghost" onClick={() => setSaveOpen(true)}>
            <Save className="h-4 w-4" /> Save prompt
          </button>
          <span className="ml-auto text-[11px] text-zinc-600">Ctrl+Enter run · Ctrl+S save</span>
        </div>

        {notice && <div className="text-xs text-accent">{notice}</div>}
      </section>

      <section className="space-y-3 min-w-0 flex flex-col xl:h-[calc(100vh-3rem)]">
        <div className="flex-1 min-h-64">
          <ResponsePanel
            status={status}
            response={response}
            error={error}
            inputTokens={usage.inputTokens}
            outputTokens={usage.outputTokens}
            durationMs={durationMs}
            model={model}
          />
        </div>
        <ToolsPanel
          systemPrompt={systemPrompt}
          userPrompt={userPrompt}
          variables={variables}
          onVariableChange={(name, value) => setVariables((v) => ({ ...v, [name]: value }))}
          onApplyOptimized={(system, user) => {
            setSystemPrompt(system);
            setUserPrompt(user);
            flash("Optimized prompt applied to the editors (library copy untouched)");
          }}
        />
      </section>

      <SavePromptDialog
        open={saveOpen}
        folders={folders}
        initialName=""
        onClose={() => setSaveOpen(false)}
        onSave={savePrompt}
      />
    </div>
  );
}

