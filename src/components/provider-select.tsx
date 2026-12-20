"use client";

import { useEffect, useState } from "react";

export type ProviderSummary = {
  id: string;
  name: string;
  kind: string;
  hasKey: boolean;
  source: "env" | "db";
  defaultModel?: string | null;
};

export function useProviders() {
  const [providers, setProviders] = useState<ProviderSummary[]>([]);
  useEffect(() => {
    fetch("/api/providers")
      .then((r) => r.json())
      .then((d) => setProviders(d.providers ?? []));
  }, []);
  return providers;
}

export function useModels(providerId: string) {
  const [models, setModels] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!providerId) {
      setModels([]);
      return;
    }
    setLoading(true);
    fetch(`/api/models?provider=${encodeURIComponent(providerId)}`)
      .then((r) => r.json())
      .then((d) => setModels((d.models ?? []).map((m: { id: string }) => m.id)))
      .catch(() => setModels([]))
      .finally(() => setLoading(false));
  }, [providerId]);
  return { models, loading };
}

export function ProviderSelect({
  providers,
  value,
  onChange,
  className,
}: {
  providers: ProviderSummary[];
  value: string;
  onChange: (id: string) => void;
  className?: string;
}) {
  return (
    <select className={className ?? "field"} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Select provider…</option>
      {providers.map((p) => (
        <option key={p.id} value={p.id} disabled={!p.hasKey}>
          {p.name} {p.hasKey ? "" : "(no key)"} · {p.source}
        </option>
      ))}
    </select>
  );
}

export function ModelInput({
  models,
  loading,
  value,
  onChange,
  listId,
  placeholder,
}: {
  models: string[];
  loading: boolean;
  value: string;
  onChange: (model: string) => void;
  listId: string;
  placeholder?: string;
}) {
  return (
    <>
      <input
        className="field font-mono !text-xs"
        list={listId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder ?? (loading ? "Loading models…" : "model id, e.g. gpt-4o-mini")}
      />
      <datalist id={listId}>
        {models.map((m) => (
          <option key={m} value={m} />
        ))}
      </datalist>
    </>
  );
}
