"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { ArrowLeft, RotateCcw, Save } from "lucide-react";
import { cn } from "@/lib/utils";

type Version = { id: string; version: number; systemPrompt: string; userPrompt: string; note: string | null; createdAt: string };

type PromptDetail = {
  id: string;
  name: string;
  description: string | null;
  systemPrompt: string;
  userPrompt: string;
  tags: string;
  category: string;
  latestVersion: number;
  versions: Version[];
};

export default function PromptDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [prompt, setPrompt] = useState<PromptDetail | null>(null);
  const [form, setForm] = useState({ name: "", description: "", systemPrompt: "", userPrompt: "", tags: "", category: "" });
  const [note, setNote] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [compareA, setCompareA] = useState<number | null>(null);
  const [compareB, setCompareB] = useState<number | null>(null);
  const [viewVersion, setViewVersion] = useState<Version | null>(null);

  const load = async () => {
    const res = await fetch(`/api/prompts/${id}`);
    if (!res.ok) return;
    const { prompt: p } = (await res.json()) as { prompt: PromptDetail };
    setPrompt(p);
    setForm({
      name: p.name,
      description: p.description ?? "",
      systemPrompt: p.systemPrompt,
      userPrompt: p.userPrompt,
      tags: (JSON.parse(p.tags || "[]") as string[]).join(", "),
      category: p.category,
    });
  };

  useEffect(() => {
    let active = true;
    fetch(`/api/prompts/${id}`)
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as { prompt: PromptDetail };
      })
      .then((data) => {
        if (!active || !data) return;
        const p = data.prompt;
        setPrompt(p);
        setForm({
          name: p.name,
          description: p.description ?? "",
          systemPrompt: p.systemPrompt,
          userPrompt: p.userPrompt,
          tags: (JSON.parse(p.tags || "[]") as string[]).join(", "),
          category: p.category,
        });
      })
      .catch(() => {
        if (active) setNotice("Failed to load prompt");
      });
    return () => {
      active = false;
    };
  }, [id]);

  const save = async () => {
    const res = await fetch(`/api/prompts/${id}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...form,
        tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean),
        versionNote: note || undefined,
      }),
    });
    if (res.ok) {
      setNotice("Saved — new version recorded");
      setNote("");
      await load();
    } else setNotice("Save failed");
  };

  const restore = async (version: number) => {
    if (!window.confirm(`Restore v${version}? History is kept; a new version will be created.`)) return;
    const res = await fetch(`/api/prompts/${id}/versions/${version}`, { method: "POST" });
    if (res.ok) {
      setNotice(`Restored v${version} as a new version`);
      await load();
    }
  };

  const versionA = prompt?.versions.find((v) => v.version === compareA);
  const versionB = prompt?.versions.find((v) => v.version === compareB);

  if (!prompt) return <div className="p-10 text-zinc-500">Loading…</div>;

  return (
    <div className="p-6 md:p-10 space-y-6">
      <Link href="/library" className="text-sm text-zinc-400 hover:text-white inline-flex items-center gap-1">
        <ArrowLeft className="h-4 w-4" /> Back to library
      </Link>

      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">{prompt.name} <span className="text-sm text-zinc-500">v{prompt.latestVersion}</span></h1>
        <button className="btn-primary" onClick={save}>
          <Save className="h-4 w-4" /> Save changes
        </button>
      </header>
      {notice && <div className="text-xs text-accent">{notice}</div>}

      <div className="grid lg:grid-cols-[minmax(0,1fr)_320px] gap-6 items-start">
        <section className="card p-4 space-y-3">
          <div className="grid md:grid-cols-2 gap-2">
            <input className="field" placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <input className="field" placeholder="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
          </div>
          <input className="field" placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <input className="field" placeholder="tags, comma, separated" value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} />
          <div>
            <div className="text-xs text-zinc-500 mb-1">System prompt</div>
            <textarea className="field font-mono !text-xs min-h-28" value={form.systemPrompt} onChange={(e) => setForm({ ...form, systemPrompt: e.target.value })} />
          </div>
          <div>
            <div className="text-xs text-zinc-500 mb-1">User prompt</div>
            <textarea className="field font-mono !text-xs min-h-48" value={form.userPrompt} onChange={(e) => setForm({ ...form, userPrompt: e.target.value })} />
          </div>
          <input className="field" placeholder="Version note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
          <p className="text-[11px] text-zinc-500">Saving changed content always creates a new version; history is never overwritten.</p>
        </section>

        <aside className="space-y-3">
          <h2 className="font-semibold text-sm">Version history</h2>
          <div className="card divide-y divide-border max-h-80 overflow-auto">
            {prompt.versions.map((v) => (
              <div key={v.id} className="p-2 text-xs flex items-center gap-2">
                <button
                  className={cn("font-mono px-1.5 py-0.5 rounded", compareA === v.version ? "bg-accent text-white" : "bg-panel-2")}
                  onClick={() => setCompareA(v.version)}
                  title="Select as A"
                >
                  v{v.version}
                </button>
                <button
                  className={cn("font-mono px-1.5 py-0.5 rounded", compareB === v.version ? "bg-accent-2 text-white" : "bg-panel-2")}
                  onClick={() => setCompareB(v.version)}
                  title="Select as B"
                >
                  B
                </button>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-zinc-300">{v.note ?? "No note"}</div>
                  <div className="text-zinc-600">{new Date(v.createdAt).toLocaleString()}</div>
                </div>
                <button className="text-zinc-500 hover:text-white" onClick={() => setViewVersion(v)}>view</button>
                <button className="text-zinc-500 hover:text-accent" onClick={() => restore(v.version)} aria-label={`Restore v${v.version}`}>
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          {versionA && versionB && (
            <div className="card p-2 text-xs space-y-2">
              <div className="font-semibold">Compare v{versionA.version} → v{versionB.version}</div>
              {[
                { label: "System", a: versionA.systemPrompt, b: versionB.systemPrompt },
                { label: "User", a: versionA.userPrompt, b: versionB.userPrompt },
              ].map((pair) => (
                <div key={pair.label}>
                  <div className="text-zinc-500">{pair.label} prompt</div>
                  <div className="grid grid-cols-2 gap-1">
                    <pre className="whitespace-pre-wrap bg-panel-2 p-1 rounded max-h-32 overflow-auto text-rose-300/80 line-through decoration-rose-500/40">{pair.a || " "}</pre>
                    <pre className="whitespace-pre-wrap bg-panel-2 p-1 rounded max-h-32 overflow-auto text-emerald-300/80">{pair.b || " "}</pre>
                  </div>
                </div>
              ))}
              <div className="text-zinc-600">Left (struck) = older, right = newer.</div>
            </div>
          )}

          {viewVersion && (
            <div className="card p-3 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold">v{viewVersion.version}</span>
                <button className="text-zinc-500 hover:text-white" onClick={() => setViewVersion(null)}>close</button>
              </div>
              <pre className="whitespace-pre-wrap bg-panel-2 p-2 rounded max-h-60 overflow-auto">{viewVersion.systemPrompt || "(no system prompt)"}</pre>
              <pre className="whitespace-pre-wrap bg-panel-2 p-2 rounded max-h-60 overflow-auto">{viewVersion.userPrompt}</pre>
            </div>
          )}
        </aside>

      </div>
    </div>
  );
}
