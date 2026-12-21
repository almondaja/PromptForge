"use client";

import { useEffect, useState } from "react";
import { KeyRound, Moon, Plus, Sun, Trash2 } from "lucide-react";
import { useTheme } from "@/components/theme-provider";
import { ProviderLinks } from "@/components/provider-select";

type Provider = {
  id: string;
  name: string;
  kind: string;
  baseUrl: string;
  hasKey: boolean;
  source: "env" | "db";
  defaultModel?: string | null;
};

type Settings = {
  activeProvider: string;
  systemPrompt: string | null;
  temperature: number;
  maxTokens: number;
  topP: number;
};

const emptyProvider = { name: "", kind: "openai-compatible", baseUrl: "", apiKey: "", defaultModel: "" };

export default function SettingsPage() {
  const { theme, toggle } = useTheme();
  const [providers, setProviders] = useState<Provider[]>([]);
  const [form, setForm] = useState(emptyProvider);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = async () => {
    const [p, s] = await Promise.all([fetch("/api/providers").then((r) => r.json()), fetch("/api/settings").then((r) => r.json())]);
    setProviders(p.providers ?? []);
    setSettings(s.settings ?? null);
  };
  useEffect(() => {
    let active = true;
    Promise.all([fetch("/api/providers").then((r) => r.json()), fetch("/api/settings").then((r) => r.json())])
      .then(([p, s]) => {
        if (!active) return;
        setProviders(p.providers ?? []);
        setSettings(s.settings ?? null);
      })
      .catch(() => {
        if (active) setNotice("Failed to load settings");
      });
    return () => {
      active = false;
    };
  }, []);

  const addProvider = async () => {
    if (!form.name.trim()) {
      setNotice("Provider name is required");
      return;
    }
    const res = await fetch("/api/providers", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(form),
    });
    if (!res.ok) {
      setNotice("Failed to add provider");
      return;
    }
    setForm(emptyProvider);
    setNotice("Provider added. The API key is encrypted server-side and never returned to the browser.");
    load();
  };

  const deleteProvider = async (id: string) => {
    if (!window.confirm("Delete this provider? Its API key is removed too.")) return;
    await fetch(`/api/providers/${id}`, { method: "DELETE" });
    load();
  };

  const saveDefaults = async () => {
    if (!settings) return;
    const res = await fetch("/api/settings", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(settings),
    });
    setNotice(res.ok ? "Defaults saved" : "Failed to save defaults");
  };

  return (
    <div className="p-6 md:p-10 space-y-8 max-w-4xl">
      <header>
        <h1 className="text-2xl md:text-3xl font-bold">Settings</h1>
        <p className="text-zinc-400 text-sm mt-1">Providers, generation defaults, theme and data.</p>
      </header>
      {notice && <div className="text-xs text-accent">{notice}</div>}

      <section className="space-y-3">
        <h2 className="font-semibold flex items-center gap-2"><KeyRound className="h-4 w-4" /> AI providers</h2>
        <div className="card divide-y divide-border">
          {providers.map((p) => (
            <div key={p.id} className="p-3 flex items-center gap-3 text-sm">
              <div className="min-w-0 flex-1">
                <div className="font-medium">{p.name} <span className="badge ml-1">{p.kind}</span></div>
                <div className="text-xs text-zinc-500 truncate">
                  {p.baseUrl || "(default endpoint)"} · key {p.hasKey ? "configured" : "missing"} · from {p.source}
                </div>
              </div>
              {p.source === "db" ? (
                <button className="btn-ghost !px-2 !py-1 hover:!text-rose-400" onClick={() => deleteProvider(p.id)} aria-label="Delete provider">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              ) : (
                <span className="text-[11px] text-zinc-500">from .env</span>
              )}
            </div>
          ))}
          {!providers.length && <div className="p-4 text-sm text-zinc-500">No providers configured yet.</div>}
        </div>

        <div className="card p-4 space-y-2">
          <h3 className="text-sm font-semibold">Add provider</h3>
          <div className="grid md:grid-cols-2 gap-2">
            <input className="field" placeholder="Display name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <select className="field" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
              <option value="openai">OpenAI</option>
              <option value="openai-compatible">OpenAI-compatible gateway</option>
              <option value="anthropic">Anthropic</option>
              <option value="google">Google Gemini</option>
            </select>
            <input className="field" type="password" autoComplete="off" placeholder="API key (stored encrypted)" value={form.apiKey} onChange={(e) => setForm({ ...form, apiKey: e.target.value })} />
            <input className="field" placeholder="Base URL (kosongkan = default provider)" value={form.baseUrl} onChange={(e) => setForm({ ...form, baseUrl: e.target.value })} />
            <input className="field" placeholder="Default model id (optional)" value={form.defaultModel} onChange={(e) => setForm({ ...form, defaultModel: e.target.value })} />
            <button className="btn-primary" onClick={addProvider}>
              <Plus className="h-4 w-4" /> Add provider
            </button>
          </div>
          <div className="pt-1">
            <ProviderLinks provider={form.kind} />
            <p className="text-[11px] text-zinc-500">
              Link docs di atas adalah halaman resmi masing-masing provider untuk menekan API key dan lihat base URL.
            </p>
          </div>
          <p className="text-[11px] text-zinc-500">
            Keys are encrypted with AES-256-GCM on the server (set ENCRYPTION_KEY in production) and are never sent to the client.
            You can also configure keys via .env: OPENAI_API_KEY, ANTHROPIC_API_KEY, GEMINI_API_KEY.
          </p>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">Generation defaults</h2>
        <div className="card p-4 space-y-2">
          {settings ? (
            <>
              <textarea
                className="field font-mono !text-xs min-h-20"
                placeholder="Default system prompt"
                value={settings.systemPrompt ?? ""}
                onChange={(e) => setSettings({ ...settings, systemPrompt: e.target.value })}
              />
              <div className="grid grid-cols-3 gap-2">
                <label className="text-xs space-y-1">
                  <span className="text-zinc-500">Temperature</span>
                  <input type="number" step="0.1" min={0} max={2} className="field" value={settings.temperature} onChange={(e) => setSettings({ ...settings, temperature: Number(e.target.value) })} />
                </label>
                <label className="text-xs space-y-1">
                  <span className="text-zinc-500">Max tokens</span>
                  <input type="number" step="64" className="field" value={settings.maxTokens} onChange={(e) => setSettings({ ...settings, maxTokens: Number(e.target.value) })} />
                </label>
                <label className="text-xs space-y-1">
                  <span className="text-zinc-500">Top-p</span>
                  <input type="number" step="0.05" min={0} max={1} className="field" value={settings.topP} onChange={(e) => setSettings({ ...settings, topP: Number(e.target.value) })} />
                </label>
              </div>
              <button className="btn-primary" onClick={saveDefaults}>Save defaults</button>
            </>
          ) : (
            <div className="text-sm text-zinc-500">Loading…</div>
          )}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">Appearance</h2>
        <div className="card p-4 flex items-center justify-between">
          <div className="text-sm">
            Theme <span className="text-zinc-500">({theme})</span>
          </div>
          <button className="btn-ghost" onClick={toggle}>
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            Switch to {theme === "dark" ? "light" : "dark"}
          </button>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">Data management</h2>
        <div className="card p-4 flex flex-wrap items-center gap-2 text-sm">
          Export all experiments:
          <a className="btn-ghost" href="/api/export?format=json" download>JSON</a>
          <a className="btn-ghost" href="/api/export?format=csv" download>CSV</a>
        </div>
      </section>
    </div>
  );
}