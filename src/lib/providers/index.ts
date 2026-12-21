import { decryptSecret } from "@/lib/crypto";
import { prisma } from "@/lib/db";
import { getOrCreateUser } from "@/lib/user";
import { createAnthropicAdapter } from "./anthropic";
import { createGoogleAdapter } from "./google";
import { createOpenAIAdapter } from "./openai";
import type { ProviderAdapter, ProviderConfig, ProviderKind } from "./types";

export type ProviderSummary = {
  id: string;
  name: string;
  kind: ProviderKind;
  baseUrl: string;
  hasKey: boolean;
  source: "env" | "db";
  defaultModel?: string | null;
};

function makeAdapter(config: ProviderConfig): ProviderAdapter {
  switch (config.kind) {
    case "anthropic":
      return createAnthropicAdapter(config);
    case "google":
      return createGoogleAdapter(config);
    default:
      return createOpenAIAdapter(config);
  }
}

export function envProviderConfigs(): ProviderConfig[] {
  const list: ProviderConfig[] = [];
  if (process.env.OPENAI_API_KEY) {
    list.push({
      id: "env-openai",
      name: "OpenAI",
      kind: "openai",
      baseUrl: process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1",
      apiKey: process.env.OPENAI_API_KEY,
    });
  }
  if (process.env.ANTHROPIC_API_KEY) {
    list.push({
      id: "env-anthropic",
      name: "Anthropic",
      kind: "anthropic",
      baseUrl: process.env.ANTHROPIC_BASE_URL ?? "https://api.anthropic.com",
      apiKey: process.env.ANTHROPIC_API_KEY,
    });
  }
  if (process.env.GEMINI_API_KEY) {
    list.push({
      id: "env-google",
      name: "Google Gemini",
      kind: "google",
      baseUrl: process.env.GEMINI_BASE_URL ?? "https://generativelanguage.googleapis.com/v1beta",
      apiKey: process.env.GEMINI_API_KEY,
    });
  }
  return list;
}

export async function allProviderSummaries(): Promise<ProviderSummary[]> {
  const env = envProviderConfigs().map((c) => ({
    id: c.id,
    name: c.name,
    kind: c.kind,
    baseUrl: c.baseUrl,
    hasKey: true,
    source: "env" as const,
  }));
  const user = await getOrCreateUser();
  const rows = await prisma.provider.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" } });
  const db = rows.map((r) => ({
    id: r.id,
    name: r.name,
    kind: r.kind as ProviderKind,
    baseUrl: r.baseUrl ?? "",
    hasKey: Boolean(r.apiKeyEnc),
    source: "db" as const,
    defaultModel: r.defaultModel,
  }));
  return [...env, ...db];
}

const DEFAULT_BASE_URL: Record<ProviderKind, string> = {
  openai: "https://api.openai.com/v1",
  "openai-compatible": "https://api.openai.com/v1",
  anthropic: "https://api.anthropic.com",
  google: "https://generativelanguage.googleapis.com/v1beta",
};

export function defaultBaseUrl(kind: ProviderKind): string {
  return DEFAULT_BASE_URL[kind] ?? DEFAULT_BASE_URL.openai;
}

export async function resolveProvider(id: string): Promise<ProviderAdapter | null> {
  const env = envProviderConfigs().find((c) => c.id === id);
  if (env) return makeAdapter(env);
  const user = await getOrCreateUser();
  const row = await prisma.provider.findFirst({ where: { id, userId: user.id } });
  if (!row) return null;
  const kind = row.kind as ProviderKind;
  const apiKey = row.apiKeyEnc
    ? decryptSecret(row.apiKeyEnc)
    : envProviderConfigs().find((config) => config.kind === kind)?.apiKey ?? "";
  if (!apiKey) return null;
  return makeAdapter({
    id: row.id,
    name: row.name,
    kind,
    baseUrl: row.baseUrl ?? defaultBaseUrl(kind),
    apiKey,
  });
}

// Model lists are fetched live from the provider. We never hardcode
// performance or pricing claims.
export async function listModels(config: ProviderConfig): Promise<{ id: string; name?: string }[]> {
  try {
    if (config.kind === "anthropic") {
      const res = await fetch(`${config.baseUrl.replace(/\/$/, "")}/v1/models`, {
        headers: { "x-api-key": config.apiKey, "anthropic-version": "2023-06-01" },
        signal: AbortSignal.timeout(10000),
      });
      if (!res.ok) return [];
      const json = (await res.json()) as { data?: { id: string; display_name?: string }[] };
      return (json.data ?? []).map((m) => ({ id: m.id, name: m.display_name }));
    }
    if (config.kind === "google") {
      const res = await fetch(`${config.baseUrl.replace(/\/$/, "")}/models`, {
        headers: { "x-goog-api-key": config.apiKey },
        signal: AbortSignal.timeout(10000),
      });
      if (!res.ok) return [];
      const json = (await res.json()) as { models?: { name: string; displayName?: string; supportedGenerationMethods?: string[] }[] };
      return (json.models ?? [])
        .filter((m) => m.supportedGenerationMethods?.includes("generateContent"))
        .map((m) => ({ id: m.name.replace(/^models\//, ""), name: m.displayName }));
    }
    const res = await fetch(`${config.baseUrl.replace(/\/$/, "")}/models`, {
      headers: { authorization: `Bearer ${config.apiKey}` },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return [];
    const json = (await res.json()) as { data?: { id: string }[] };
    return (json.data ?? []).map((m) => ({ id: m.id })).sort((a, b) => a.id.localeCompare(b.id));
  } catch {
    return [];
  }
}

export type { ProviderAdapter, ProviderConfig, ProviderKind } from "./types";
