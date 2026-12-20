import { providerError, readSSE } from "./sse";
import type { ChatMessage, GenerateParams, ProviderAdapter, ProviderConfig, StreamEvent } from "./types";

type AnthropicEvent = {
  type: string;
  delta?: { type?: string; text?: string };
  message?: { usage?: { input_tokens?: number } };
  usage?: { output_tokens?: number };
};

export function createAnthropicAdapter(config: ProviderConfig): ProviderAdapter {
  return {
    config,
    async *stream(messages: ChatMessage[], params: GenerateParams, signal: AbortSignal): AsyncGenerator<StreamEvent> {
      const system = messages.filter((m) => m.role === "system").map((m) => m.content).join("\n\n");
      const rest = messages.filter((m) => m.role !== "system");
      const res = await fetch(`${config.baseUrl.replace(/\/$/, "")}/v1/messages`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": config.apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: params.model,
          system: system || undefined,
          messages: rest,
          max_tokens: params.maxTokens ?? 1024,
          temperature: params.temperature,
          top_p: params.topP,
          stream: true,
        }),
        signal,
      });
      if (!res.ok || !res.body) {
        yield { type: "error", message: await providerError(res, config.name) };
        return;
      }
      for await (const data of readSSE(res.body)) {
        let event: AnthropicEvent;
        try {
          event = JSON.parse(data);
        } catch {
          continue;
        }
        if (event.type === "content_block_delta" && event.delta?.text) {
          yield { type: "text", text: event.delta.text };
        } else if (event.type === "message_start" && event.message?.usage) {
          yield { type: "usage", inputTokens: event.message.usage.input_tokens };
        } else if (event.type === "message_delta" && event.usage) {
          yield { type: "usage", outputTokens: event.usage.output_tokens };
        } else if (event.type === "error") {
          yield { type: "error", message: `${config.name}: stream error` };
          return;
        }
      }
      yield { type: "done" };
    },
  };
}
