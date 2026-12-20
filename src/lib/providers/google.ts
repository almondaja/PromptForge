import { providerError, readSSE } from "./sse";
import type { ChatMessage, GenerateParams, ProviderAdapter, ProviderConfig, StreamEvent } from "./types";

type GeminiChunk = {
  candidates?: { content?: { parts?: { text?: string }[] } }[];
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
};

export function createGoogleAdapter(config: ProviderConfig): ProviderAdapter {
  return {
    config,
    async *stream(messages: ChatMessage[], params: GenerateParams, signal: AbortSignal): AsyncGenerator<StreamEvent> {
      const system = messages.filter((m) => m.role === "system").map((m) => m.content).join("\n\n");
      const contents = messages
        .filter((m) => m.role !== "system")
        .map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] }));
      const base = config.baseUrl.replace(/\/$/, "");
      const url = `${base}/models/${encodeURIComponent(params.model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(config.apiKey)}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          systemInstruction: system ? { parts: [{ text: system }] } : undefined,
          contents,
          generationConfig: {
            temperature: params.temperature,
            maxOutputTokens: params.maxTokens,
            topP: params.topP,
          },
        }),
        signal,
      });
      if (!res.ok || !res.body) {
        yield { type: "error", message: await providerError(res, config.name) };
        return;
      }
      for await (const data of readSSE(res.body)) {
        let chunk: GeminiChunk;
        try {
          chunk = JSON.parse(data);
        } catch {
          continue;
        }
        const text = chunk.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
        if (text) yield { type: "text", text };
        if (chunk.usageMetadata) {
          yield {
            type: "usage",
            inputTokens: chunk.usageMetadata.promptTokenCount,
            outputTokens: chunk.usageMetadata.candidatesTokenCount,
          };
        }
      }
      yield { type: "done" };
    },
  };
}
