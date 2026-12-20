import { providerError, readSSE } from "./sse";
import type { ChatMessage, GenerateParams, ProviderAdapter, ProviderConfig, StreamEvent } from "./types";

type OpenAIDelta = {
  choices?: { delta?: { content?: string } }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number };
};

// Works for OpenAI and any OpenAI-compatible gateway (base URL configurable).
export function createOpenAIAdapter(config: ProviderConfig): ProviderAdapter {
  return {
    config,
    async *stream(messages: ChatMessage[], params: GenerateParams, signal: AbortSignal): AsyncGenerator<StreamEvent> {
      const res = await fetch(`${config.baseUrl.replace(/\/$/, "")}/chat/completions`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${config.apiKey}`,
        },
        body: JSON.stringify({
          model: params.model,
          messages,
          temperature: params.temperature,
          max_tokens: params.maxTokens,
          top_p: params.topP,
          stream: true,
          stream_options: { include_usage: true },
        }),
        signal,
      });
      if (!res.ok || !res.body) {
        yield { type: "error", message: await providerError(res, config.name) };
        return;
      }
      for await (const data of readSSE(res.body)) {
        if (data === "[DONE]") break;
        let chunk: OpenAIDelta;
        try {
          chunk = JSON.parse(data);
        } catch {
          continue;
        }
        const text = chunk.choices?.[0]?.delta?.content;
        if (text) yield { type: "text", text };
        if (chunk.usage) {
          yield {
            type: "usage",
            inputTokens: chunk.usage.prompt_tokens,
            outputTokens: chunk.usage.completion_tokens,
          };
        }
      }
      yield { type: "done" };
    },
  };
}
