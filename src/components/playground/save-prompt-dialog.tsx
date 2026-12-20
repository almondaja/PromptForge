"use client";

import { useEffect, useState } from "react";

export type SavePayload = {
  name: string;
  description: string;
  tags: string;
  category: string;
  folderId: string | null;
};

export function SavePromptDialog({
  open,
  folders,
  initialName,
  onClose,
  onSave,
}: {
  open: boolean;
  folders: { id: string; name: string }[];
  initialName: string;
  onClose: () => void;
  onSave: (payload: SavePayload) => Promise<void>;
}) {
  const [form, setForm] = useState<SavePayload>({
    name: initialName,
    description: "",
    tags: "",
    category: "general",
    folderId: null,
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (open) window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const submit = async () => {
    if (!form.name.trim() || saving) return;
    setSaving(true);
    try {
      await onSave(form);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Save prompt">
      <div className="card w-full max-w-md p-5 space-y-3">
        <h2 className="font-semibold">Save prompt</h2>
        <input
          className="field"
          placeholder="Name"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
        <input
          className="field"
          placeholder="Description (optional)"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
        <div className="grid grid-cols-2 gap-2">
          <input
            className="field"
            placeholder="tags, comma, separated"
            value={form.tags}
            onChange={(e) => setForm({ ...form, tags: e.target.value })}
          />
          <input
            className="field"
            placeholder="category"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          />
        </div>
        <select
          className="field"
          value={form.folderId ?? ""}
          onChange={(e) => setForm({ ...form, folderId: e.target.value || null })}
        >
          <option value="">No folder</option>
          {folders.map((f) => (
            <option key={f.id} value={f.id}>{f.name}</option>
          ))}
        </select>
        <div className="flex justify-end gap-2 pt-1">
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={submit} disabled={!form.name.trim() || saving}>
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}
