"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Folder, Search, Star } from "lucide-react";

export type PromptRecord = {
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
};

export function LibraryPanel({
  refreshKey,
  onLoad,
}: {
  refreshKey: number;
  onLoad: (prompt: PromptRecord) => void;
}) {
  const [prompts, setPrompts] = useState<PromptRecord[]>([]);
  const [folders, setFolders] = useState<{ id: string; name: string }[]>([]);
  const [recent, setRecent] = useState<{ id: string; title: string; model: string }[]>([]);
  const [q, setQ] = useState("");
  const [folderId, setFolderId] = useState<string>("");

  useEffect(() => {
    fetch("/api/prompts")
      .then((r) => r.json())
      .then((d) => setPrompts(d.prompts ?? []));
    fetch("/api/folders")
      .then((r) => r.json())
      .then((d) => setFolders(d.folders ?? []));
    fetch("/api/experiments")
      .then((r) => r.json())
      .then((d) => setRecent((d.experiments ?? []).slice(0, 5)));
  }, [refreshKey]);

  const filtered = useMemo(
    () =>
      prompts.filter(
        (p) =>
          (!folderId || p.folderId === folderId) &&
          (!q || `${p.name} ${p.description ?? ""} ${p.tags}`.toLowerCase().includes(q.toLowerCase()))
      ),
    [prompts, q, folderId]
  );

  return (
    <div className="card flex flex-col min-h-0">
      <div className="p-3 border-b border-border space-y-2">
        <div className="relative">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500" />
          <input
            className="field !pl-7 !py-1.5 !text-xs"
            placeholder="Search prompts…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <select className="field !py-1.5 !text-xs" value={folderId} onChange={(e) => setFolderId(e.target.value)}>
          <option value="">All folders</option>
          {folders.map((f) => (
            <option key={f.id} value={f.id}>{f.name}</option>
          ))}
        </select>
      </div>
      <div className="overflow-auto p-2 space-y-1 text-sm">
        {filtered.map((p) => (
          <button
            key={p.id}
            onClick={() => onLoad(p)}
            className="w-full text-left rounded-lg px-2 py-2 hover:bg-panel-2 transition-colors"
          >
            <div className="flex items-center gap-1.5">
              {p.isFavorite && <Star className="h-3 w-3 text-amber-400 fill-amber-400" />}
              <span className="truncate font-medium text-[13px]">{p.name}</span>
              <span className="ml-auto text-[10px] text-zinc-500">v{p.latestVersion}</span>
            </div>
            {p.folder && (
              <div className="text-[10px] text-zinc-500 inline-flex items-center gap-1 mt-0.5">
                <Folder className="h-2.5 w-2.5" /> {p.folder.name}
              </div>
            )}
          </button>
        ))}
        {!filtered.length && (
          <div className="text-xs text-zinc-500 p-3">
            No saved prompts. <Link href="/library" className="text-accent">Open the library</Link> to create one.
          </div>
        )}
      </div>
      <div className="border-t border-border p-2 space-y-1">
        <div className="px-1 text-[11px] text-zinc-500">Recent experiments</div>
        {recent.map((experiment) => (
          <Link key={experiment.id} href={`/history#${experiment.id}`} className="block rounded px-2 py-1 text-xs hover:bg-panel-2">
            <div className="truncate">{experiment.title}</div>
            <div className="truncate text-[10px] text-zinc-500">{experiment.model}</div>
          </Link>
        ))}
        {!recent.length && <div className="px-2 py-1 text-[11px] text-zinc-500">No recent runs.</div>}
      </div>
    </div>
  );
}
