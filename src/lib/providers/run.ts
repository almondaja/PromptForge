import type { ChatMessage, GenerateParams, ProviderAdapter, StreamEvent } from "./types";

export function withRequestTimeout(signal: AbortSignal): AbortSignal {
  const configured = Number(process.env.LLM_TIMEOUT_MS ?? 120_000);
  const timeoutMs = Number.isFinite(configured) && configured > 0 ? configured : 120_000;
  return AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]);
}

export type CollectedRun = {
  text: string;
  inputTokens?: number;
  outputTokens?: number;
  error?: string;
};

export async function collectRun(
  adapter: ProviderAdapter,
  messages: ChatMessage[],
  params: GenerateParams,
  signal: AbortSignal
): Promise<CollectedRun> {
  let text = "";
  let inputTokens: number | undefined;
  let outputTokens: number | undefined;
  let error: string | undefined;
  for await (const event of adapter.stream(messages, params, signal) as AsyncGenerator<StreamEvent>) {
    if (event.type === "text") text += event.text;
    else if (event.type === "usage") {
      inputTokens = event.inputTokens ?? inputTokens;
      outputTokens = event.outputTokens ?? outputTokens;
    } else if (event.type === "error") {
      error = event.message;
      break;
    }
  }
  return { text, inputTokens, outputTokens, error };
}
