"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Copy, FolderPlus, Plus, Search, Star, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

type PromptRecord = {
  id: string;
  name: string;
  description: string | null;
  systemPrompt: string;
  userPrompt: string;
  tags: string;
  category: string;
  isFavorite: boolean;
  latestVersion: number;
  folderId: string | null;
  folder?: { id: string; name: string } | null;
  updatedAt: string;
};

type FolderRecord = { id: string; name: string; _count?: { prompts: number } };

const emptyForm = {
  name: "",
  description: "",
  systemPrompt: "",
  userPrompt: "",
  tags: "",
  category: "general",
  folderId: "",
};

export default function LibraryPage() {
  const [prompts, setPrompts] = useState<PromptRecord[]>([]);
  const [folders, setFolders] = useState<FolderRecord[]>([]);
  const [q, setQ] = useState("");
  const [tag, setTag] = useState("");
  const [category, setCategory] = useState("");
  const [favorite, setFavorite] = useState(false);
  const [folderId, setFolderId] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [newFolder, setNewFolder] = useState("");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (tag) params.set("tag", tag);
    if (category) params.set("category", category);
    if (favorite) params.set("favorite", "1");
    if (folderId) params.set("folderId", folderId);
    const [p, f] = await Promise.all([
      fetch(`/api/prompts?${params}`).then((r) => r.json()),
      fetch("/api/folders").then((r) => r.json()),
    ]);
    setPrompts(p.prompts ?? []);
    setFolders(f.folders ?? []);
  }, [q, tag, category, favorite, folderId]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const p of prompts) {
      try {
        for (const t of JSON.parse(p.tags) as string[]) set.add(t);
      } catch {
        // ignore malformed tags
      }
    }
    return [...set];
  }, [prompts]);

  const create = async () => {
    if (!form.name.trim()) {
      setError("Name is required");
      return;
    }
    const res = await fetch("/api/prompts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...form,
        folderId: form.folderId || null,
        tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean),
      }),
    });
    if (!res.ok) {
      setError("Failed to create prompt");
      return;
    }
    setForm(emptyForm);
    setFormOpen(false);
    setError(null);
    load();
  };

  const duplicate = async (p: PromptRecord) => {
    await fetch("/api/prompts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: `${p.name} (copy)`,
        description: p.description,
        systemPrompt: p.systemPrompt,
        userPrompt: p.userPrompt,
        tags: JSON.parse(p.tags || "[]"),
        category: p.category,
        folderId: p.folderId,
      }),
    });
    load();
  };

  const remove = async (id: string) => {
    if (!window.confirm("Delete this prompt and all its versions?")) return;
    await fetch(`/api/prompts/${id}`, { method: "DELETE" });
    load();
  };

  const toggleFavorite = async (p: PromptRecord) => {
    await fetch(`/api/prompts/${p.id}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ isFavorite: !p.isFavorite, saveVersion: false }),
    });
    load();
  };

  const addFolder = async () => {
    if (!newFolder.trim()) return;
    await fetch("/api/folders", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: newFolder.trim() }),
    });
    setNewFolder("");
    load();
  };

  const removeFolder = async (id: string) => {
    if (!window.confirm("Delete folder? Prompts inside are kept.")) return;
    await fetch(`/api/folders/${id}`, { method: "DELETE" });
    load();
  };

  return (
    <div className="p-6 md:p-10 space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold">Prompt Library</h1>
          <p className="text-zinc-400 text-sm mt-1">Create, organize and version your prompts.</p>
        </div>
        <button className="btn-primary" onClick={() => setFormOpen((v) => !v)}>
          <Plus className="h-4 w-4" /> New prompt
        </button>
      </header>

      {formOpen && (
        <div className="card p-4 space-y-2">
          <div className="grid md:grid-cols-2 gap-2">
            <input className="field" placeholder="Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <input className="field" placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <textarea className="field font-mono !text-xs min-h-20" placeholder="System prompt" value={form.systemPrompt} onChange={(e) => setForm({ ...form, systemPrompt: e.target.value })} />
          <textarea className="field font-mono !text-xs min-h-24" placeholder="User prompt" value={form.userPrompt} onChange={(e) => setForm({ ...form, userPrompt: e.target.value })} />
          <div className="grid grid-cols-3 gap-2">
            <input className="field" placeholder="tags, comma, separated" value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} />
            <input className="field" placeholder="category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
            <select className="field" value={form.folderId} onChange={(e) => setForm({ ...form, folderId: e.target.value })}>
              <option value="">No folder</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
            </select>
          </div>
          {error && <div className="text-xs text-rose-400">{error}</div>}
          <div className="flex gap-2">
            <button className="btn-primary" onClick={create}>Create</button>
            <button className="btn-ghost" onClick={() => setFormOpen(false)}>Cancel</button>
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-[240px_minmax(0,1fr)] gap-6 items-start">
        <aside className="space-y-3">
          <div className="relative">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500" />
            <input className="field !pl-7" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <select className="field" value={tag} onChange={(e) => setTag(e.target.value)}>
            <option value="">All tags</option>
            {allTags.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
          <input className="field" placeholder="Filter category" value={category} onChange={(e) => setCategory(e.target.value)} />
          <label className="flex items-center gap-2 text-sm text-zinc-400">
            <input type="checkbox" checked={favorite} onChange={(e) => setFavorite(e.target.checked)} /> Favorites only
          </label>

          <div className="card p-2 space-y-1">
            <div className="text-xs uppercase tracking-wider text-zinc-500 px-1 pb-1">Folders</div>
            <button
              onClick={() => setFolderId("")}
              className={cn("w-full text-left text-sm rounded px-2 py-1", folderId === "" ? "bg-panel-2 text-white" : "text-zinc-400 hover:text-white")}
            >
              All prompts
            </button>
            {folders.map((f) => (
              <div key={f.id} className="group flex items-center">
                <button
                  onClick={() => setFolderId(f.id)}
                  className={cn("flex-1 text-left text-sm rounded px-2 py-1 truncate", folderId === f.id ? "bg-panel-2 text-white" : "text-zinc-400 hover:text-white")}
                >
                  {f.name} <span className="text-zinc-600 text-xs">{f._count?.prompts ?? 0}</span>
                </button>
                <button onClick={() => removeFolder(f.id)} className="opacity-0 group-hover:opacity-100 text-zinc-500 hover:text-rose-400" aria-label={`Delete folder ${f.name}`}>
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
            <div className="flex gap-1 pt-1">
              <input className="field !py-1 !text-xs" placeholder="New folder" value={newFolder} onChange={(e) => setNewFolder(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addFolder()} />
              <button className="btn-ghost !px-2" onClick={addFolder} aria-label="Add folder">
                <FolderPlus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </aside>
        <div className="space-y-2">
          {prompts.map((p) => (
            <div key={p.id} className="card p-3 flex items-center gap-3">
              <button onClick={() => toggleFavorite(p)} aria-label="Toggle favorite">
                <Star className={cn("h-4 w-4", p.isFavorite ? "text-amber-400 fill-amber-400" : "text-zinc-600 hover:text-amber-300")} />
              </button>
              <div className="min-w-0 flex-1">
                <Link href={`/library/${p.id}`} className="font-medium hover:text-accent truncate block">{p.name}</Link>
                <div className="text-xs text-zinc-500 truncate">
                  v{p.latestVersion} · {p.category}
                  {p.folder ? ` · ${p.folder.name}` : ""} · updated {new Date(p.updatedAt).toLocaleDateString()}
                  {p.description ? ` · ${p.description}` : ""}
                </div>
              </div>
              <button className="btn-ghost !px-2 !py-1" onClick={() => duplicate(p)} aria-label="Duplicate">
                <Copy className="h-3.5 w-3.5" />
              </button>
              <button className="btn-ghost !px-2 !py-1 hover:!text-rose-400" onClick={() => remove(p.id)} aria-label="Delete">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
          {!prompts.length && (
            <div className="card p-8 text-center text-zinc-500 text-sm">
              No prompts match. Create one or clear filters.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

