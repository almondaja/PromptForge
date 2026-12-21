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
  const [result, setResult] = useState<{ providerId: string; models: string[] }>({
    providerId: "",
    models: [],
  });

  useEffect(() => {
    if (!providerId) return;
    let active = true;
    fetch(`/api/models?provider=${encodeURIComponent(providerId)}`)
      .then((r) => r.json())
      .then((d) => {
        if (active) {
          setResult({ providerId, models: (d.models ?? []).map((m: { id: string }) => m.id) });
        }
      })
      .catch(() => {
        if (active) setResult({ providerId, models: [] });
      });
    return () => {
      active = false;
    };
  }, [providerId]);

  const models = result.providerId === providerId ? result.models : [];
  const loading = Boolean(providerId) && result.providerId !== providerId;
  return { models, loading };
}

export function ProviderLinks({ provider }: { provider?: string }) {
  const links: Record<string, { url: string; name: string; hint: string }> = {
    openai: {
      name: "OpenAI",
      url: "https://platform.openai.com/api-keys",
      hint: "API key: platform.openai.com/api-keys · Base URL default: https://api.openai.com/v1 (biarkan kosong)",
    },
    anthropic: {
      name: "Anthropic",
      url: "https://console.anthropic.com/settings/keys",
      hint: "API key: console.anthropic.com/settings/keys · Base URL default: https://api.anthropic.com (biarkan kosong)",
    },
    google: {
      name: "Google Gemini",
      url: "https://aistudio.google.com/app/apikey",
      hint: "API key: aistudio.google.com/app/apikey · Base URL default: https://generativelanguage.googleapis.com/v1beta (biarkan kosong)",
    },
    "openai-compatible": {
      name: "OpenAI-compatible gateway",
      url: "https://platform.openai.com/docs/api-reference/chat/completions",
      hint: "Base URL & API key dari dashboard gateway (mis. https://api.openai.com/v1). Endpoint hanya menerima POST /chat/completions + stream.",
    },
  };
  const link = links[provider ?? ""] ?? links["openai-compatible"];
  return (
    <div className="space-y-1 text-[11px] text-zinc-400">
      <p>
        <span className="font-medium text-zinc-300">Get API key &amp; base URL:</span>{" "}
        <a className="underline text-accent" href={link.url}>
          {link.name} docs
        </a>
      </p>
      <p>{link.hint}</p>
    </div>
  );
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
