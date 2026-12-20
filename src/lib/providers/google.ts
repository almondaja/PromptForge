import { providerError, readSSE } from "./sse";
import type { ChatMessage, GenerateParams, ProviderAdapter, ProviderConfig, StreamEvent } from "./types";

type GeminiContentNode = { content?: { type?: string; text?: string }[] };

type GeminiChunk = {
  candidates?: { content?: { parts?: { text?: string }[] } }[];
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
  output?: GeminiContentNode;
  steps?: (GeminiContentNode & {
    metadata?: { usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number } };
  })[];
};

function extractGeminiText(chunk: GeminiChunk): string {
  if (chunk.candidates?.[0]?.content?.parts?.length) {
    return chunk.candidates[0].content.parts.map((p) => p.text ?? "").join("");
  }
  const from = (nodes: GeminiContentNode[]) =>
    nodes.flatMap((n) => n.content ?? []).filter((c) => c.type === "text").map((c) => c.text ?? "").join("");
  const steps: GeminiContentNode[] = chunk.steps ?? [];
  return from(chunk.output ? [chunk.output] : []) || from(steps);
}

function extractUsage(chunk: GeminiChunk): StreamEvent | null {
  const u = chunk.usageMetadata ?? chunk.steps?.find((s) => s.metadata?.usageMetadata)?.metadata?.usageMetadata;
  if (!u) return null;
  return { type: "usage", inputTokens: u.promptTokenCount, outputTokens: u.candidatesTokenCount };
}

export function createGoogleAdapter(config: ProviderConfig): ProviderAdapter {
  return {
    config,
    async *stream(messages: ChatMessage[], params: GenerateParams, signal: AbortSignal): AsyncGenerator<StreamEvent> {
      const system = messages.filter((m) => m.role === "system").map((m) => m.content).join("\n\n");
      const contents = messages
        .filter((m) => m.role !== "system")
        .map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] }));
      const base = config.baseUrl.replace(/\/$/, "");

      // Legacy (still widely supported) first, Interactions API as fallback on 404.
      const attempts = [
        {
          url: `${base}/models/${encodeURIComponent(params.model)}:streamGenerateContent?alt=sse`,
          body: {
            systemInstruction: system ? { parts: [{ text: system }] } : undefined,
            contents,
            generationConfig: { temperature: params.temperature, maxOutputTokens: params.maxTokens, topP: params.topP },
          },
        },
        {
          url: `${base}/interactions`,
          body: {
            model: params.model,
            input: messages.map((m) => ({ type: m.role === "system" ? "system" : "user_input", content: m.content })),
          },
        },
      ];

      let res: Response | null = null;
      let failed: string | null = null;
      for (const attempt of attempts) {
        const r = await fetch(attempt.url, {
          method: "POST",
          headers: { "content-type": "application/json", "x-goog-api-key": config.apiKey },
          body: JSON.stringify(attempt.body),
          signal,
        });
        if (r.ok && r.body) {
          res = r;
          break;
        }
        failed = await providerError(r, config.name);
        if (r.status !== 404) break;
      }
      if (!res || !res.body) {
        yield { type: "error", message: failed ?? "Gemini request failed" };
        return;
      }

      if (res.headers.get("content-type")?.includes("text/event-stream")) {
        for await (const data of readSSE(res.body)) {
          let chunk: GeminiChunk;
          try {
            chunk = JSON.parse(data);
          } catch {
            continue;
          }
          const text = extractGeminiText(chunk);
          if (text) yield { type: "text", text };
          const usage = extractUsage(chunk);
          if (usage) yield usage;
        }
      } else {
        let chunk: GeminiChunk;
        try {
          chunk = (await res.json()) as GeminiChunk;
        } catch {
          yield { type: "error", message: "Gemini returned an unreadable response" };
          return;
        }
        const text = extractGeminiText(chunk);
        if (text) yield { type: "text", text };
        const usage = extractUsage(chunk);
        if (usage) yield usage;
      }
      yield { type: "done" };
    },
  };
}
